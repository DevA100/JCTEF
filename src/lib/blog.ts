import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import type { PortableTextBlock } from "next-sanity";
import type { SanityImageObject } from "next-sanity/image";
import type { ComponentType } from "react";
import { client } from "@/sanity/client";
import { sanityConfigured } from "@/sanity/env";
import { POST_QUERY, POST_SLUGS_QUERY, POSTS_QUERY } from "@/sanity/queries";
import { POSTS_TAG, postTag } from "@/sanity/tags";

/**
 * Blog posts come from Sanity (edited at /studio) once
 * NEXT_PUBLIC_SANITY_PROJECT_ID is set. Until then, and as a fallback while
 * the migration is checked, they come from the MDX files in content/blog.
 * TODO(after the migration is confirmed): delete content/blog, the MDX
 * half of this file, src/mdx-components.tsx, src/lib/mdx and @next/mdx.
 */

export type PostCover = {
  src: string;
  alt: string;
  /** Known for the migrated covers; optional for new ones. */
  width?: number;
  height?: number;
  /** Sanity covers: the image with its crop and hotspot, for next-sanity/image. */
  sanity?: SanityImageObject;
};

/**
 * Frontmatter at the top of each content/blog/<slug>.mdx file.
 *
 *   title: "…"
 *   date: "YYYY-MM-DD"
 *   excerpt: "…"            (used for the card, and for the meta description
 *                            and Open Graph when there's no description)
 *   description: "…"        (optional; 120-160 characters, for search results and
 *                            link previews when the excerpt is longer)
 *   author: "JCTEF"
 *   cover:                  (optional; leave out or empty for a branded placeholder)
 *     src: "/images/blog/<slug>.png"   or a res.cloudinary.com URL
 *     alt: "…"
 *     width: 1273           (optional)
 *     height: 511           (optional)
 *   tags: ["…"]             (optional)
 *   oldUrl: "…"             (migrated posts only)
 *
 * The flat form `cover: "<url>"` plus `coverAlt: "…"` is accepted too. The URL
 * always comes from the file name; a `slug` field is ignored.
 */
type RawFrontmatter = {
  title: string;
  date: string | Date;
  excerpt?: string;
  description?: string;
  author?: string;
  cover?: string | Partial<PostCover> | null;
  coverAlt?: string;
  tags?: string[] | string;
  slug?: string;
  oldUrl?: string;
};

export type PostFrontmatter = {
  title: string;
  /** YYYY-MM-DD */
  date: string;
  excerpt: string;
  /** For search results and link previews: `description`, or the excerpt. */
  description: string;
  author: string;
  cover?: PostCover;
  tags: string[];
  /** Where the post lived on the old WordPress site. */
  oldUrl?: string;
};

/** A post's text: Portable Text from Sanity, or a compiled MDX file. */
export type PostBody = { source: "sanity"; body: PortableTextBlock[] } | { source: "mdx"; Content: ComponentType };

export type PostSummary = PostFrontmatter & { slug: string };
export type Post = PostSummary & PostBody;

const DIR = path.join(process.cwd(), "content", "blog");
const PUBLIC = path.join(process.cwd(), "public");

/* -------------------------------------------------------------------------- */
/* MDX (content/blog) — the fallback until Sanity is set up                   */
/* -------------------------------------------------------------------------- */

function mdxSlugs(): string[] {
  return readdirSync(DIR)
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => file.slice(0, -".mdx".length));
}

/** A usable cover, or undefined so the branded placeholder is shown instead. */
function normaliseCover(raw: RawFrontmatter, slug: string): PostCover | undefined {
  const value = typeof raw.cover === "string" ? { src: raw.cover } : (raw.cover ?? {});
  const src = value.src?.trim();
  if (!src) return undefined;

  if (src.startsWith("/")) {
    // A local file that isn't there would be a broken image: skip it.
    if (!existsSync(path.join(PUBLIC, src))) {
      console.warn(`Blog post "${slug}": cover ${src} is not in public/, showing the placeholder.`);
      return undefined;
    }
  } else if (!src.startsWith("https://res.cloudinary.com/")) {
    console.warn(`Blog post "${slug}": cover must be in public/ or on res.cloudinary.com, showing the placeholder.`);
    return undefined;
  }

  const width = Number(value.width) || undefined;
  const height = Number(value.height) || undefined;
  return {
    src,
    alt: (value.alt ?? raw.coverAlt ?? "").trim(),
    ...(width && height ? { width, height } : {}),
  };
}

function normalise(raw: RawFrontmatter, slug: string): PostFrontmatter {
  const date = raw.date instanceof Date ? raw.date.toISOString().slice(0, 10) : String(raw.date).slice(0, 10);
  const tags = Array.isArray(raw.tags) ? raw.tags : raw.tags ? raw.tags.split(",") : [];
  return {
    title: raw.title,
    date,
    excerpt: raw.excerpt?.trim() ?? "",
    description: raw.description?.trim() || raw.excerpt?.trim() || "",
    author: raw.author?.trim() || "JCTEF",
    cover: normaliseCover(raw, slug),
    tags: tags.map((t) => String(t).trim()).filter(Boolean),
    ...(raw.oldUrl ? { oldUrl: raw.oldUrl } : {}),
  };
}

async function mdxPost(slug: string): Promise<Post | null> {
  if (!mdxSlugs().includes(slug)) return null;
  const mod = (await import(`@content/blog/${slug}.mdx`)) as {
    default: ComponentType;
    frontmatter: RawFrontmatter;
  };
  return { slug, ...normalise(mod.frontmatter, slug), source: "mdx", Content: mod.default };
}

/* -------------------------------------------------------------------------- */
/* Sanity                                                                     */
/* -------------------------------------------------------------------------- */

type SanityImage = SanityImageObject & {
  alt?: string;
  asset: { _id?: string; url?: string; metadata?: { dimensions?: { width: number; height: number } } };
};

type SanityPostRow = {
  title: string;
  slug: string;
  publishedAt: string;
  author?: string | null;
  excerpt?: string | null;
  tags?: string[] | null;
  coverImage?: SanityImage | null;
  body?: PortableTextBlock[] | null;
};

function fromSanity(row: SanityPostRow): PostSummary {
  const image = row.coverImage?.asset ? row.coverImage : null;
  const size = image?.asset.metadata?.dimensions;
  const excerpt = row.excerpt?.trim() ?? "";
  return {
    slug: row.slug,
    title: row.title,
    date: row.publishedAt.slice(0, 10),
    excerpt,
    description: excerpt,
    author: row.author?.trim() || "JCTEF Team",
    tags: (row.tags ?? []).map((t) => t.trim()).filter(Boolean),
    cover: image
      ? {
          src: image.asset.url ?? "",
          alt: image.alt?.trim() ?? "",
          ...(size ? { width: size.width, height: size.height } : {}),
          sanity: image,
        }
      : undefined,
  };
}

/*
 * Cached until the webhook expires their tag (a post was published, changed
 * or unpublished), and at most an hour as a safety net if a webhook is missed.
 */

async function sanityPosts(): Promise<PostSummary[]> {
  "use cache";
  cacheTag(POSTS_TAG);
  cacheLife("hours");
  const rows = await client.fetch<SanityPostRow[]>(POSTS_QUERY);
  return rows.map(fromSanity);
}

async function sanitySlugs(): Promise<string[]> {
  "use cache";
  cacheTag(POSTS_TAG);
  cacheLife("hours");
  return client.fetch<string[]>(POST_SLUGS_QUERY);
}

async function sanityPost(slug: string): Promise<Post | null> {
  "use cache";
  cacheTag(postTag(slug));
  cacheLife("hours");
  const row = await client.fetch<SanityPostRow | null>(POST_QUERY, { slug });
  return row ? { ...fromSanity(row), source: "sanity", body: row.body ?? [] } : null;
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

/** Every published post's slug, for generateStaticParams. */
export async function getPostSlugs(): Promise<string[]> {
  return sanityConfigured ? sanitySlugs() : mdxSlugs();
}

/** One published post, or null (unknown slug, draft or unpublished). */
export async function getPost(slug: string): Promise<Post | null> {
  // Not a possible slug (including undefined, which Next.js passes while
  // collecting the share-image routes): no post, and no call to Sanity.
  if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  return sanityConfigured ? sanityPost(slug) : mdxPost(slug);
}

/** All published posts, newest first. */
export async function getPosts(): Promise<PostSummary[]> {
  if (sanityConfigured) return sanityPosts();
  const posts = await Promise.all(mdxSlugs().map(mdxPost));
  return posts.filter((p): p is Post => p !== null).sort((a, b) => b.date.localeCompare(a.date));
}

export function formatPostDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
