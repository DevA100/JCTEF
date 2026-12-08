/**
 * One-off: copies the blog posts in content/blog/*.mdx into Sanity.
 *
 *   npm run migrate:blog -- --dry-run    # check only, changes nothing
 *   npm run migrate:blog                 # migrate
 *   npm run migrate:blog -- --overwrite  # also replace posts already in Sanity
 *
 * Needs Node 22.18+ (it runs TypeScript directly). Reads .env.local:
 *   NEXT_PUBLIC_SANITY_PROJECT_ID, NEXT_PUBLIC_SANITY_DATASET,
 *   SANITY_WRITE_TOKEN (an Editor token, only for the real run; never on
 *   Netlify, never in git, delete it in Sanity afterwards).
 *
 * Safe to run again:
 * - Each post gets a fixed document ID made from its slug, so a re-run
 *   finds the same document instead of creating a duplicate.
 * - Posts already in Sanity are skipped (they may have been edited in the
 *   Studio since) unless --overwrite is given.
 * - Sanity stores identical images once, so re-uploading creates no copies.
 *
 * Posts are created as published (not drafts), with the same slug as the
 * MDX file, so every URL and WordPress redirect keeps working. The MDX files
 * are left alone.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient, type SanityClient } from "@sanity/client";
import { markdownToPortableText } from "@portabletext/markdown";
import { compileSchema, defineSchema } from "@portabletext/schema";
import { parse as parseYaml } from "yaml";

const ROOT = path.resolve(import.meta.dirname, "..");
const BLOG_DIR = path.join(ROOT, "content", "blog");
const PUBLIC_DIR = path.join(ROOT, "public");
const EXCERPT_MIN = 120;
const EXCERPT_MAX = 160;
const API_VERSION = "2026-03-01";

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const OVERWRITE = args.has("--overwrite");

try {
  process.loadEnvFile(path.join(ROOT, ".env.local"));
} catch {
  // No .env.local: use the environment as it is.
}

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

type Frontmatter = {
  title?: string;
  date?: string | Date;
  excerpt?: string;
  description?: string;
  author?: string;
  cover?: string | { src?: string; alt?: string } | null;
  coverAlt?: string;
  tags?: string[] | string;
};

type Block = { _type: string; _key: string; [key: string]: unknown };

type Report = {
  slug: string;
  status: "would create" | "would replace" | "created" | "replaced" | "skipped (already in Sanity)" | "failed";
  id: string;
  imagesUploaded: number;
  /** Things to check by hand in the Studio. */
  check: string[];
  /** Why it failed, if it did. */
  errors: string[];
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Fixed document ID per slug. Hashed because Sanity IDs are limited to 128
 * characters (some slugs are nearly that long), and without a "." (IDs with
 * a dot, like drafts.x, aren't public, so the website couldn't read them).
 */
const documentId = (slug: string) => `post-${createHash("sha256").update(slug).digest("hex").slice(0, 24)}`;

/** Keys that are the same on every run, so --overwrite produces the same document. */
function keyMaker(slug: string) {
  let n = 0;
  return () => createHash("sha256").update(`${slug}:${n++}`).digest("hex").slice(0, 12);
}

function splitFrontmatter(source: string): { data: Frontmatter; body: string } {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: source };
  return { data: (parseYaml(match[1]) ?? {}) as Frontmatter, body: match[2] };
}

/** The schema of the post's "Text" field (src/sanity/schema/post.ts), for the converter. */
const bodySchema = compileSchema(
  defineSchema({
    styles: [{ name: "normal" }, { name: "h2" }, { name: "h3" }, { name: "blockquote" }],
    lists: [{ name: "bullet" }, { name: "number" }],
    decorators: [{ name: "strong" }, { name: "em" }],
    annotations: [{ name: "link", fields: [{ name: "href", type: "string" }] }],
    // Markdown images arrive as { src, alt, title } and are uploaded below.
    blockObjects: [
      {
        name: "image",
        fields: [
          { name: "src", type: "string" },
          { name: "alt", type: "string" },
          { name: "title", type: "string" },
        ],
      },
    ],
  }),
);

const UNSAFE_URL = /^(javascript|vbscript|data):/i;

/** An image as bytes, from public/ or any https URL (Cloudinary dreezy and fccjt5sr included). */
async function readImage(src: string): Promise<{ bytes: Buffer; filename: string; contentType?: string }> {
  if (src.startsWith("/")) {
    const file = path.join(PUBLIC_DIR, src);
    if (!file.startsWith(PUBLIC_DIR) || !existsSync(file)) throw new Error(`${src} is not in public/`);
    return { bytes: readFileSync(file), filename: path.basename(file) };
  }
  if (!/^https:\/\//.test(src)) throw new Error(`unsupported image address ${src}`);
  const response = await fetch(src, { redirect: "follow" });
  if (!response.ok) throw new Error(`${src} returned HTTP ${response.status}`);
  const contentType = response.headers.get("content-type") ?? undefined;
  if (contentType && !contentType.startsWith("image/")) throw new Error(`${src} is not an image (${contentType})`);
  const name = decodeURIComponent(new URL(src).pathname.split("/").pop() || "image");
  const ext = path.extname(name) ? "" : `.${(contentType ?? "image/jpeg").split("/")[1].split(";")[0].replace("jpeg", "jpg")}`;
  return { bytes: Buffer.from(await response.arrayBuffer()), filename: name + ext, contentType };
}

/** Uploads an image (or, in a dry run, only checks it can be read). Returns the asset ID. */
async function uploadImage(client: SanityClient | null, src: string): Promise<{ assetId: string; kb: number }> {
  const image = await readImage(src);
  const kb = Math.round(image.bytes.length / 1024);
  if (!client) return { assetId: "(dry run)", kb };
  const asset = await client.assets.upload("image", image.bytes, {
    filename: image.filename,
    contentType: image.contentType,
  });
  return { assetId: asset._id, kb };
}

/* -------------------------------------------------------------------------- */
/* One post                                                                   */
/* -------------------------------------------------------------------------- */

async function migratePost(file: string, client: SanityClient | null): Promise<Report> {
  const slug = file.slice(0, -".mdx".length);
  const id = documentId(slug);
  const report: Report = { slug, status: DRY_RUN ? "would create" : "created", id, imagesUploaded: 0, check: [], errors: [] };

  try {
    const { data, body } = splitFrontmatter(readFileSync(path.join(BLOG_DIR, file), "utf8"));

    // Already there? Don't undo edits made in the Studio unless asked.
    // (In a dry run, client is null here and main() does this check read-only.)
    if (client) {
      const existing = await client.getDocument(id);
      if (existing && !OVERWRITE) {
        report.status = "skipped (already in Sanity)";
        return report;
      }
      if (existing) report.status = DRY_RUN ? "would replace" : "replaced";
      // A post with the same slug made by hand in the Studio would clash.
      const clash = await client.fetch<string | null>(`*[_type == "post" && slug.current == $slug && _id != $id][0]._id`, {
        slug,
        id,
      });
      if (clash) throw new Error(`another post (${clash}) already uses this slug`);
    }

    // Required fields.
    const title = data.title?.trim();
    if (!title) throw new Error("no title");
    const date = data.date instanceof Date ? data.date.toISOString().slice(0, 10) : String(data.date ?? "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`date "${data.date}" isn't YYYY-MM-DD`);

    // Excerpt: Sanity has one summary field (120–160 characters). Prefer the
    // SEO description when it fits (it was written to that length).
    const description = data.description?.trim() ?? "";
    const longExcerpt = data.excerpt?.trim() ?? "";
    const fits = (text: string) => text.length >= EXCERPT_MIN && text.length <= EXCERPT_MAX;
    const excerpt = fits(description) ? description : longExcerpt || description;
    if (!excerpt) report.check.push("No excerpt: write one (120–160 characters).");
    else if (!fits(excerpt))
      report.check.push(
        `Excerpt is ${excerpt.length} characters (needs ${EXCERPT_MIN}–${EXCERPT_MAX}); the Studio won't publish changes until it's fixed.`,
      );

    // Body: Markdown -> Portable Text, then upload any images in it.
    const degradations: string[] = [];
    const blocks = markdownToPortableText(body, {
      schema: bodySchema,
      keyGenerator: keyMaker(slug),
      onDegradation: ({ degradations: list }) => {
        for (const d of list) degradations.push(`${d.type}${d.line ? ` (line ${d.line} of the Markdown)` : ""}`);
      },
    }) as unknown as Block[];

    const content: Block[] = [];
    let removedRules = 0;
    for (const block of blocks) {
      // Horizontal rules aren't part of the Sanity schema: the converter
      // turns them into a "---" paragraph, which is dropped here.
      const children = block.children as { text?: string }[] | undefined;
      if (block._type === "block" && children?.length === 1 && /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(children[0].text ?? "")) {
        removedRules++;
        continue;
      }
      if (block._type === "block") {
        // Links: only safe addresses, as in the Studio.
        const markDefs = (block.markDefs as { _type: string; href?: string }[] | undefined) ?? [];
        for (const def of markDefs) {
          if (def._type === "link" && (!def.href || UNSAFE_URL.test(def.href.replace(/\s/g, "")))) {
            report.check.push(`Removed an unsafe link (${def.href ?? "empty"}).`);
            def.href = "#";
          }
          delete (def as { title?: string }).title;
        }
        content.push(block);
        continue;
      }
      if (block._type === "image") {
        const src = String(block.src ?? "");
        const alt = String(block.alt ?? "").trim();
        try {
          const { assetId } = await uploadImage(client, src);
          report.imagesUploaded++;
          if (!alt) report.check.push(`Image ${src} has no alt text: add it in the Studio.`);
          content.push({
            _type: "image",
            _key: block._key,
            asset: { _type: "reference", _ref: assetId },
            ...(alt ? { alt } : {}),
            ...(block.title ? { caption: String(block.title) } : {}),
          });
        } catch (error) {
          report.check.push(`Couldn't copy image ${src} (${(error as Error).message}); it was left out.`);
        }
        continue;
      }
      report.check.push(`Left out a "${block._type}" block the blog schema doesn't support.`);
    }
    if (removedRules) report.check.push(`Removed ${removedRules} horizontal rule(s) ("---" dividers): the blog has no divider block.`);
    const otherLosses = degradations.filter((d) => !d.startsWith("horizontal-rule-to-text"));
    if (otherLosses.length) report.check.push(`Formatting the blog doesn't support was simplified: ${otherLosses.join("; ")}.`);

    // Cover image.
    const rawCover = typeof data.cover === "string" ? { src: data.cover } : (data.cover ?? {});
    const coverSrc = rawCover.src?.trim();
    const coverAlt = (rawCover.alt ?? data.coverAlt ?? "").trim();
    let coverImage: Record<string, unknown> | undefined;
    if (coverSrc) {
      try {
        const { assetId, kb } = await uploadImage(client, coverSrc);
        report.imagesUploaded++;
        coverImage = { _type: "image", asset: { _type: "reference", _ref: assetId }, ...(coverAlt ? { alt: coverAlt } : {}) };
        if (!coverAlt) report.check.push("Cover has no alt text: add it in the Studio.");
        else if (/^cover image for/i.test(coverAlt))
          report.check.push(`Cover alt text is generic ("${coverAlt.slice(0, 50)}…"): worth describing the picture.`);
        if (kb > 5000) report.check.push(`Cover is large (${kb} KB); fine for Sanity, just noting it.`);
      } catch (error) {
        report.check.push(`Couldn't copy the cover (${(error as Error).message}): the post will show the branded placeholder.`);
      }
    } else {
      report.check.push("No cover image: the branded placeholder is shown.");
    }

    const tags = (Array.isArray(data.tags) ? data.tags : data.tags ? String(data.tags).split(",") : [])
      .map((t) => String(t).trim())
      .filter(Boolean);

    const doc = {
      _id: id,
      _type: "post",
      title,
      slug: { _type: "slug", current: slug },
      publishedAt: date,
      author: data.author?.trim() || "JCTEF Team",
      excerpt,
      ...(coverImage ? { coverImage } : {}),
      ...(tags.length ? { tags } : {}),
      body: content,
    };

    if (client && !DRY_RUN) {
      // A fixed ID: creates the post the first time, replaces it with --overwrite.
      await client.createOrReplace(doc);
    }
  } catch (error) {
    report.status = "failed";
    report.errors.push((error as Error).message);
  }
  return report;
}

/* -------------------------------------------------------------------------- */
/* Main                                                                       */
/* -------------------------------------------------------------------------- */

async function main() {
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ?? "";
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";
  const token = process.env.SANITY_WRITE_TOKEN ?? "";

  let client: SanityClient | null = null;
  if (DRY_RUN) {
    // A dry run reads Sanity only if it's set up (to report which posts are
    // already there); it never writes, and never uploads.
    if (projectId && token) client = createClient({ projectId, dataset, apiVersion: API_VERSION, token, useCdn: false, perspective: "raw" });
  } else {
    if (!projectId || !token) {
      console.error("Set NEXT_PUBLIC_SANITY_PROJECT_ID and SANITY_WRITE_TOKEN in .env.local (see .env.example), or use --dry-run.");
      process.exit(1);
    }
    client = createClient({ projectId, dataset, apiVersion: API_VERSION, token, useCdn: false, perspective: "raw" });
  }

  // In a dry run with a client, uploads must not happen: pass null to the
  // image step but keep the client for the "already there?" check.
  const files = readdirSync(BLOG_DIR).filter((f) => f.endsWith(".mdx")).sort();
  console.log(
    `${DRY_RUN ? "DRY RUN (nothing is written)" : "MIGRATING"}: ${files.length} posts from content/blog → ` +
      `${projectId ? `Sanity project ${projectId}, dataset "${dataset}"` : "(no Sanity project set)"}${OVERWRITE ? ", replacing existing posts" : ""}\n`,
  );

  const reports: Report[] = [];
  for (const file of files) {
    const report = await migratePost(file, DRY_RUN ? null : client);
    if (DRY_RUN && client) {
      const existing = await client.getDocument(report.id);
      if (existing && report.status !== "failed") report.status = OVERWRITE ? "would replace" : "skipped (already in Sanity)";
    }
    reports.push(report);
    const mark = report.status === "failed" ? "✗" : report.check.length ? "!" : "✓";
    console.log(`${mark} ${report.slug}\n    ${report.status} · ${report.imagesUploaded} image(s) ${DRY_RUN ? "checked" : "uploaded"} · id ${report.id}`);
    for (const line of report.errors) console.log(`    ERROR: ${line}`);
    for (const line of report.check) console.log(`    check: ${line}`);
  }

  const count = (s: Report["status"]) => reports.filter((r) => r.status === s).length;
  const images = reports.reduce((n, r) => n + r.imagesUploaded, 0);
  console.log(`\n${"-".repeat(60)}`);
  console.log(
    DRY_RUN
      ? `Would migrate ${count("would create") + count("would replace")} of ${reports.length} posts (${count("would replace")} replacing), ${images} image(s) readable.`
      : `Migrated ${count("created") + count("replaced")} of ${reports.length} posts (${count("replaced")} replaced), ${images} image(s) uploaded.`,
  );
  console.log(`Skipped (already in Sanity): ${count("skipped (already in Sanity)")}`);
  console.log(`Failed: ${count("failed")}`);
  console.log(`Need a manual check: ${reports.filter((r) => r.check.length).length}`);
  if (count("failed")) process.exitCode = 1;
}

await main();
