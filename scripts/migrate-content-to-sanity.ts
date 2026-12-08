/**
 * One-off: copies the site content in src/lib/content.ts into Sanity
 * (phase 2): impact figures, hero slides, outreach gallery, events, cohort 1,
 * alumni and their stories, the team, FAQs and the Tech Paragon highlight.
 *
 *   npm run migrate:content -- --dry-run    # check only, changes nothing
 *   npm run migrate:content                 # migrate
 *   npm run migrate:content -- --overwrite  # also replace documents already in Sanity
 *
 * Needs Node 22.18+ (it runs TypeScript directly). Reads .env.local:
 *   NEXT_PUBLIC_SANITY_PROJECT_ID, NEXT_PUBLIC_SANITY_DATASET,
 *   SANITY_WRITE_TOKEN (an Editor token, only for the real run; never on
 *   Netlify, never in git, delete it in Sanity afterwards).
 *
 * Safe to run again:
 * - Every document has a fixed ID (e.g. "alumni-teslim-jinadu"), so a
 *   re-run finds it instead of creating a duplicate.
 * - Documents already in Sanity are skipped (they may have been edited in
 *   the Studio since) unless --overwrite is given.
 * - Sanity stores identical images once, so re-uploading creates no copies.
 *
 * Documents are created published (not drafts). content.ts is left alone.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient, type SanityClient } from "@sanity/client";
import lexorank from "lexorank";
import { alumni, cohorts, events, faqs, heroSlides, home, outreachPhotos, programmes, team } from "../src/lib/content.ts";

const { LexoRank } = lexorank;
const ROOT = path.resolve(import.meta.dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const API_VERSION = "2026-03-01";
const DREEZY = "https://res.cloudinary.com/dreezy/image/upload/";

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const OVERWRITE = args.has("--overwrite");

try {
  process.loadEnvFile(path.join(ROOT, ".env.local"));
} catch {
  // No .env.local: use the environment as it is.
}

/* -------------------------------------------------------------------------- */
/* Report                                                                     */
/* -------------------------------------------------------------------------- */

type Status = "would create" | "would replace" | "created" | "replaced" | "skipped (already in Sanity)" | "failed";
type Row = { id: string; label: string; status: Status; images: number; check: string[]; errors: string[] };
const rows: Row[] = [];
/** People photos, for the "check the crop by hand" list. */
const photoNotes: string[] = [];

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
const shortHash = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 12);

/** Keys that are the same on every run. */
function keyMaker(seed: string) {
  let n = 0;
  return () => shortHash(`${seed}:${n++}`);
}

/** Ranks in the same format as the Studio's "Reset order" (orderable-document-list). */
function rankMaker() {
  let rank = LexoRank.min();
  return () => {
    rank = rank.genNext().genNext();
    return rank.toString();
  };
}

/** Width and height from a JPEG, PNG or WebP header (for the report only). */
function imageSize(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.readUInt32BE(0) === 0x89504e47) return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    const chunk = bytes.toString("ascii", 12, 16);
    if (chunk === "VP8X") return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
    if (chunk === "VP8 ") return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
    if (chunk === "VP8L") {
      const b = bytes.readUInt32LE(21);
      return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
    }
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i < bytes.length) {
      if (bytes[i] !== 0xff) return null;
      const marker = bytes[i + 1];
      const length = bytes.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { height: bytes.readUInt16BE(i + 5), width: bytes.readUInt16BE(i + 7) };
      }
      i += 2 + length;
    }
  }
  return null;
}

type Upload = { assetId: string; width?: number; height?: number };
const uploads = new Map<string, Upload>();

/** Reads an image (public/ file, a Cloudinary dreezy public ID, or an https URL) and uploads it (not in a dry run). */
async function uploadImage(client: SanityClient | null, source: string): Promise<Upload> {
  const cached = uploads.get(source);
  if (cached) return cached;

  let bytes: Buffer;
  let filename: string;
  let contentType: string | undefined;
  if (source.startsWith("/")) {
    const file = path.join(PUBLIC_DIR, source);
    if (!file.startsWith(PUBLIC_DIR) || !existsSync(file)) throw new Error(`${source} is not in public/`);
    bytes = readFileSync(file);
    filename = path.basename(file);
  } else {
    const url = /^https:\/\//.test(source) ? source : DREEZY + source;
    const response = await fetch(url, { redirect: "follow" });
    if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
    contentType = response.headers.get("content-type") ?? undefined;
    if (contentType && !contentType.startsWith("image/")) throw new Error(`${url} is not an image (${contentType})`);
    bytes = Buffer.from(await response.arrayBuffer());
    const name = decodeURIComponent(new URL(url).pathname.split("/").pop() || "image");
    filename = path.extname(name) ? name : `${name}.${(contentType ?? "image/jpeg").split("/")[1].split(";")[0].replace("jpeg", "jpg")}`;
  }

  const size = imageSize(bytes) ?? undefined;
  const result: Upload = { assetId: "(dry run)", ...size };
  if (client && !DRY_RUN) {
    const asset = await client.assets.upload("image", bytes, { filename, contentType });
    result.assetId = asset._id;
    const dims = (asset.metadata as { dimensions?: { width: number; height: number } } | undefined)?.dimensions;
    if (dims) Object.assign(result, dims);
  }
  uploads.set(source, result);
  return result;
}

type Hotspot = { x: number; y: number; width: number; height: number };
/** Top-centre: faces in head-and-shoulders photos stay in frame in square crops. */
const FACE_TOP_CENTRE: Hotspot = { x: 0.5, y: 0.32, width: 0.6, height: 0.5 };

/** A Sanity image field value (with hotspot, alt text and any extra fields). */
async function image(
  client: SanityClient | null,
  row: Row,
  source: string,
  fields: Record<string, unknown>,
  hotspot?: Hotspot,
  key?: string,
) {
  const upload = await uploadImage(client, source);
  row.images++;
  return {
    _type: "image",
    ...(key ? { _key: key } : {}),
    asset: { _type: "reference", _ref: upload.assetId },
    ...(hotspot
      ? {
          hotspot: { _type: "sanity.imageHotspot", ...hotspot },
          crop: { _type: "sanity.imageCrop", top: 0, bottom: 0, left: 0, right: 0 },
        }
      : {}),
    ...fields,
    _size: upload, // removed before writing; for the report
  };
}

/** Notes a person's photo for the manual check list. */
function notePersonPhoto(who: string, img: { _size?: Upload }) {
  const size = img._size;
  if (!size?.width || !size.height) {
    photoNotes.push(`${who}: couldn't read its size; check the crop.`);
    return;
  }
  const { width, height } = size;
  const reasons: string[] = [];
  if (width > height * 1.05) reasons.push(`landscape (${width}×${height}): the face may not be in the centre`);
  if (Math.min(width, height) < 480) reasons.push(`small (${width}×${height}): may look soft on large screens`);
  if (reasons.length) photoNotes.push(`${who}: ${reasons.join("; ")}.`);
}

/** Removes the report-only _size fields before writing. */
function clean<T>(value: T): T {
  return JSON.parse(JSON.stringify(value, (key, v) => (key === "_size" ? undefined : v)));
}

/** A plain-text paragraph as Portable Text. */
function paragraph(text: string, key: string) {
  return { _type: "block", _key: key, style: "normal", markDefs: [], children: [{ _type: "span", _key: `${key}s`, text, marks: [] }] };
}

/** "2026-04" -> "April 2026". */
function monthYear(date: string) {
  const [year, month] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

/* -------------------------------------------------------------------------- */
/* Writing one document                                                       */
/* -------------------------------------------------------------------------- */

async function migrate(
  client: SanityClient | null,
  readClient: SanityClient | null,
  id: string,
  label: string,
  build: (row: Row) => Promise<Record<string, unknown>>,
) {
  const row: Row = { id, label, status: DRY_RUN ? "would create" : "created", images: 0, check: [], errors: [] };
  rows.push(row);
  try {
    const existing = readClient ? await readClient.getDocument(id) : null;
    if (existing && !OVERWRITE) {
      row.status = "skipped (already in Sanity)";
      return;
    }
    if (existing) row.status = DRY_RUN ? "would replace" : "replaced";
    const doc = clean({ _id: id, ...(await build(row)) });
    if (client && !DRY_RUN) await client.createOrReplace(doc as { _id: string; _type: string });
  } catch (error) {
    row.status = "failed";
    row.errors.push((error as Error).message);
  }
}

/* -------------------------------------------------------------------------- */
/* Main                                                                       */
/* -------------------------------------------------------------------------- */

async function main() {
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ?? "";
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";
  const token = process.env.SANITY_WRITE_TOKEN ?? "";

  let client: SanityClient | null = null;
  if (projectId && token) {
    client = createClient({ projectId, dataset, apiVersion: API_VERSION, token, useCdn: false, perspective: "raw" });
  } else if (!DRY_RUN) {
    console.error("Set NEXT_PUBLIC_SANITY_PROJECT_ID and SANITY_WRITE_TOKEN in .env.local (see .env.example), or use --dry-run.");
    process.exit(1);
  }
  // A dry run reads Sanity (to report what's already there) but never writes or uploads.
  const writer = DRY_RUN ? null : client;

  console.log(
    `${DRY_RUN ? "DRY RUN (nothing is written)" : "MIGRATING"}: src/lib/content.ts → ` +
      `${projectId ? `Sanity project ${projectId}, dataset "${dataset}"` : "(no Sanity project set)"}${OVERWRITE ? ", replacing existing documents" : ""}\n`,
  );

  /* Site settings ---------------------------------------------------------- */
  await migrate(writer, client, "siteSettings", "Site settings (impact figures, hero slides, outreach gallery)", async (row) => {
    const key = keyMaker("siteSettings");
    const heroImages = [];
    for (const slide of heroSlides) {
      // The old crop's vertical focus ("center 35%") becomes the hotspot.
      const y = Number(slide.focus.match(/(\d+)%/)?.[1] ?? 50) / 100;
      heroImages.push(await image(writer, row, slide.publicId, { alt: slide.alt }, { x: 0.5, y, width: 0.6, height: 0.5 }, key()));
    }
    const gallery = [];
    for (const photo of outreachPhotos) {
      const source = photo.src ?? photo.publicId;
      gallery.push(await image(writer, row, source, { alt: photo.alt, caption: photo.caption }, undefined, key()));
    }
    if (gallery.length !== 6) row.check.push(`The gallery has ${gallery.length} photos; the Studio requires exactly 6.`);
    row.check.push(
      "Hero and gallery crops: Cloudinary used to find faces automatically; Sanity crops around the hotspot. Hero hotspots were set from the old focus point, gallery photos are centred. Open each in Site settings and set the hotspot on the people.",
    );
    if (home.impact.stats.length > 4) row.check.push(`${home.impact.stats.length} impact figures; the Studio allows 4.`);
    return {
      _type: "siteSettings",
      impactFigures: home.impact.stats.map((stat) => ({ _type: "impactFigure", _key: key(), value: stat.value, label: stat.label })),
      heroSlides: heroImages,
      outreachGallery: gallery,
    };
  });

  /* Events ----------------------------------------------------------------- */
  for (const ev of events) {
    await migrate(writer, client, `event-${ev.slug}`, `Event: ${ev.title}`, async (row) => {
      const tba = ev.startsAt === null;
      if (tba) row.check.push(`"${ev.dateLabel}": add the date in the Studio when it's known.`);
      if (ev.venue && ev.venueConfirmed === false) row.check.push("Venue not confirmed: switch on \"Venue confirmed\" once it's final.");
      if (ev.cta && !/^(https:\/\/|\/(?!\/))/.test(ev.cta.href)) row.check.push(`Button link ${ev.cta.href} isn't https or a site path.`);
      return {
        _type: "event",
        title: ev.title,
        slug: { _type: "slug", current: ev.slug },
        ...(ev.subtitle ? { tagline: ev.subtitle } : {}),
        dateToBeAnnounced: tba,
        ...(tba ? { toBeAnnouncedText: ev.dateLabel } : {}),
        ...(ev.startsAt ? { startDateTime: new Date(ev.startsAt).toISOString() } : {}),
        ...(ev.endsAt ? { endDateTime: new Date(ev.endsAt).toISOString() } : {}),
        area: ev.location,
        ...(ev.venue ? { venue: ev.venue } : {}),
        venueConfirmed: ev.venueConfirmed ?? false,
        description: ev.summary,
        ...(ev.image ? { poster: await image(writer, row, ev.image.src, { alt: ev.image.alt }) } : {}),
        ...(ev.cta ? { registrationLabel: ev.cta.label, registrationUrl: ev.cta.href } : {}),
      };
    });
  }

  /* Cohorts ---------------------------------------------------------------- */
  for (const c of cohorts) {
    await migrate(writer, client, `cohort-${c.number}`, `Cohort ${c.number}`, async () => ({
      _type: "cohort",
      number: c.number,
      label: `Class of ${c.endDate.slice(0, 4)}`,
      startDate: c.startDate,
      endDate: c.endDate,
      format: c.format,
      summary: c.summary,
    }));
  }

  /* Alumni ----------------------------------------------------------------- */
  const alumniRank = rankMaker();
  const featured = alumni.filter((person) => person.testimonial).length;
  for (const person of alumni) {
    const rank = alumniRank();
    await migrate(writer, client, `alumni-${slugify(person.name)}`, `Alumni: ${person.name}`, async (row) => {
      if (!cohorts.some((c) => c.number === person.cohort)) throw new Error(`cohort ${person.cohort} doesn't exist`);
      const photo = person.image
        ? await image(writer, row, person.image, { alt: `${person.name}, JCTEF alumni` }, FACE_TOP_CENTRE)
        : undefined;
      if (photo) notePersonPhoto(`Alumni: ${person.name}`, photo);
      else row.check.push("No photo: initials are shown.");
      const story = person.testimonial;
      return {
        _type: "alumni",
        orderRank: rank,
        name: person.name,
        profession: person.profession,
        location: person.location,
        ...(photo ? { photo } : {}),
        cohort: { _type: "reference", _ref: `cohort-${person.cohort}` },
        ...(story
          ? {
              story: {
                type: story.kind,
                ...(story.kind === "summary" ? { pronoun: story.pronoun ?? "they" } : {}),
                text: story.text,
              },
              featuredOnHomepage: true,
            }
          : { featuredOnHomepage: false }),
      };
    });
  }
  if (featured > 3) rows.at(-1)?.check.push(`${featured} alumni have stories; only 3 can be on the homepage.`);

  /* Team ------------------------------------------------------------------- */
  const teamRank = rankMaker();
  for (const member of team) {
    const rank = teamRank();
    await migrate(writer, client, `teamMember-${slugify(member.name)}`, `Team: ${member.name}`, async (row) => {
      const photo = member.image
        ? await image(writer, row, member.image, { alt: `${member.name}, ${member.role} at JCTEF` }, FACE_TOP_CENTRE)
        : undefined;
      if (photo) notePersonPhoto(`Team: ${member.name}`, photo);
      else row.check.push("No photo: initials are shown.");
      if (member.bio && member.bio.length > 200) row.check.push(`Bio is ${member.bio.length} characters; the Studio allows 200.`);
      return {
        _type: "teamMember",
        orderRank: rank,
        name: member.name,
        role: member.role,
        location: member.location,
        ...(photo ? { photo } : {}),
        ...(member.bio ? { bio: member.bio } : {}),
        ...(member.linkedin ? { linkedin: member.linkedin } : {}),
      };
    });
  }

  /* FAQs ------------------------------------------------------------------- */
  const faqRank = rankMaker();
  for (const item of faqs) {
    const rank = faqRank();
    await migrate(writer, client, `faq-${shortHash(item.question)}`, `FAQ: ${item.question}`, async (row) => {
      const placeholder = /\bTODO\b/i.test(item.answer);
      const answer = placeholder ? `[PLACEHOLDER: to be written by the JCTEF team] ${item.answer.replace(/\bTODO:?\s*/gi, "")}` : item.answer;
      if (placeholder) row.check.push("The answer was a TODO: it's marked [PLACEHOLDER] for the team to write.");
      return {
        _type: "faq",
        orderRank: rank,
        question: item.question,
        answer: [paragraph(answer, shortHash(`${item.question}:p`))],
        ...(item.link ? { linkLabel: item.link.label, linkUrl: item.link.href } : {}),
      };
    });
  }

  /* Highlights ------------------------------------------------------------- */
  const highlightRank = rankMaker();
  for (const initiative of programmes.initiatives) {
    for (const h of initiative.highlights ?? []) {
      const rank = highlightRank();
      await migrate(writer, client, `highlight-${slugify(h.title)}`, `Highlight: ${h.title}`, async (row) => {
        const key = keyMaker(`highlight-${h.title}`);
        const images = [];
        for (const img of h.images) images.push(await image(writer, row, img.src, { alt: img.alt }, undefined, key()));
        return {
          _type: "highlight",
          orderRank: rank,
          title: h.title,
          initiative: initiative.id,
          dateLabel: monthYear(h.date),
          location: h.location,
          description: h.description,
          images,
          // The team wants the Tech Paragon's inaugural meetup on the Institute page only.
          showOn: ["institute"],
        };
      });
    }
  }

  /* Report ----------------------------------------------------------------- */
  for (const row of rows) {
    const mark = row.status === "failed" ? "✗" : row.check.length ? "!" : "✓";
    console.log(`${mark} ${row.label}\n    ${row.status} · ${row.images} image(s) ${DRY_RUN ? "checked" : "uploaded"} · id ${row.id}`);
    for (const line of row.errors) console.log(`    ERROR: ${line}`);
    for (const line of row.check) console.log(`    check: ${line}`);
  }

  console.log("\nPeople photos to check by hand (hotspot set top-centre for square crops):");
  console.log(photoNotes.length ? photoNotes.map((line) => `  - ${line}`).join("\n") : "  none flagged; still worth a quick look at each square crop.");

  const count = (s: Status) => rows.filter((r) => r.status === s).length;
  const images = new Set([...uploads.keys()]).size;
  console.log(`\n${"-".repeat(60)}`);
  console.log(
    DRY_RUN
      ? `Would migrate ${count("would create") + count("would replace")} of ${rows.length} documents (${count("would replace")} replacing), ${images} distinct image(s) readable.`
      : `Migrated ${count("created") + count("replaced")} of ${rows.length} documents (${count("replaced")} replaced), ${images} distinct image(s) uploaded.`,
  );
  console.log(`Skipped (already in Sanity): ${count("skipped (already in Sanity)")}`);
  console.log(`Failed: ${count("failed")}`);
  console.log(`Need a manual check: ${rows.filter((r) => r.check.length).length}`);
  if (count("failed")) process.exitCode = 1;
}

await main();
