import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { PortableTextBlock } from "next-sanity";
import type { SanityImageObject } from "next-sanity/image";
import { client } from "@/sanity/client";
import { sanityConfigured } from "@/sanity/env";
import {
  ALUMNI_QUERY,
  EVENTS_QUERY,
  FAQS_QUERY,
  HIGHLIGHTS_QUERY,
  SITE_SETTINGS_QUERY,
  TEAM_QUERY,
} from "@/sanity/queries";
import { typeTag } from "@/sanity/tags";

/**
 * Site content edited in Sanity Studio (/studio): homepage figures and
 * photos, events, alumni and cohorts, team, FAQs and highlights. Copy that
 * rarely changes (headings, programme text) is still in src/lib/content.ts.
 *
 * Every read is cached with a tag per document type ("sanity:event" …), so
 * pages stay static. Publishing in the Studio calls /api/revalidate, which
 * expires just that type's tag. Cached at most an hour if a webhook is missed.
 *
 * If Sanity can't be reached (or isn't set up), these throw: the build stops
 * with a clear message instead of publishing pages with empty sections, and
 * a failed refresh keeps the last good page.
 */

/** A Sanity image as queried (asset URL and size), with its alt text and caption. */
export type CmsImage = SanityImageObject & {
  alt?: string;
  caption?: string;
  asset: { _id: string; url: string; metadata?: { lqip?: string; dimensions?: { width: number; height: number } } };
};

async function load<T>(what: string, query: string, params: Record<string, unknown> = {}): Promise<T> {
  if (!sanityConfigured) {
    throw new Error(
      `Can't load ${what}: NEXT_PUBLIC_SANITY_PROJECT_ID isn't set. The site reads ${what} from Sanity (see "Blog (Sanity)" in README.md).`,
    );
  }
  try {
    return await client.fetch<T>(query, params);
  } catch (error) {
    throw new Error(
      `Couldn't load ${what} from Sanity (${(error as Error).message}). Stopping, so the site isn't published with empty sections. Check Sanity's status and NEXT_PUBLIC_SANITY_PROJECT_ID, then try again.`,
      { cause: error },
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Site settings: impact figures, hero slides, outreach gallery               */
/* -------------------------------------------------------------------------- */

export type SiteSettings = {
  impactFigures: { value: string; label: string }[];
  heroSlides: CmsImage[];
  outreachGallery: CmsImage[];
};

export async function getSiteSettings(): Promise<SiteSettings> {
  "use cache";
  cacheTag(typeTag("siteSettings"));
  cacheLife("hours");
  const settings = await load<Partial<SiteSettings> | null>("site settings", SITE_SETTINGS_QUERY);
  if (!settings) {
    throw new Error(
      "The \"Site settings\" document is missing in Sanity. Run the content migration (npm run migrate:content), or open Site settings in the Studio and publish it.",
    );
  }
  return {
    impactFigures: settings.impactFigures ?? [],
    heroSlides: (settings.heroSlides ?? []).filter((image) => image?.asset),
    outreachGallery: (settings.outreachGallery ?? []).filter((image) => image?.asset),
  };
}

/* -------------------------------------------------------------------------- */
/* Events                                                                     */
/* -------------------------------------------------------------------------- */

export type CmsEvent = {
  title: string;
  slug: string;
  tagline?: string | null;
  dateToBeAnnounced?: boolean | null;
  toBeAnnouncedText?: string | null;
  startDateTime?: string | null;
  endDateTime?: string | null;
  area: string;
  venue?: string | null;
  venueConfirmed?: boolean | null;
  description: string;
  poster?: CmsImage | null;
  registrationLabel?: string | null;
  registrationUrl?: string | null;
  secondaryCtaLabel?: string | null;
  secondaryCtaUrl?: string | null;
};

/** Every published event, past ones included (src/lib/events.ts drops those). */
export async function getEvents(): Promise<CmsEvent[]> {
  "use cache";
  cacheTag(typeTag("event"));
  cacheLife("hours");
  return load<CmsEvent[]>("events", EVENTS_QUERY);
}

/* -------------------------------------------------------------------------- */
/* Alumni, cohorts and homepage stories                                       */
/* -------------------------------------------------------------------------- */

export type AlumnusStory = { type?: "quote" | "summary"; pronoun?: "she" | "he" | "they"; text?: string };

export type CmsAlumnus = {
  name: string;
  profession: string;
  location: string;
  photo?: CmsImage | null;
  story?: AlumnusStory | null;
  featuredOnHomepage?: boolean | null;
  cohort?: { number: number; label: string; startDate: string; endDate: string; format?: string; summary?: string } | null;
};

async function getAlumni(): Promise<CmsAlumnus[]> {
  "use cache";
  // Alumni show their cohort's class name, so a cohort change refreshes them too.
  cacheTag(typeTag("alumni"), typeTag("cohort"));
  cacheLife("hours");
  return load<CmsAlumnus[]>("alumni", ALUMNI_QUERY);
}

/**
 * Alumni grouped by class (the cohort's class name, e.g. "Class of 2026"),
 * newest class first; within a class, in the order set in the Studio.
 */
export async function getAlumniByClass(): Promise<{ label: string; alumni: CmsAlumnus[] }[]> {
  const classes = new Map<string, { label: string; newest: string; alumni: CmsAlumnus[] }>();
  for (const person of await getAlumni()) {
    if (!person.cohort) continue; // Its cohort isn't published yet.
    const { label, endDate } = person.cohort;
    const group = classes.get(label) ?? { label, newest: endDate, alumni: [] };
    if (endDate > group.newest) group.newest = endDate;
    group.alumni.push(person);
    classes.set(label, group);
  }
  return [...classes.values()]
    .sort((a, b) => b.newest.localeCompare(a.newest))
    .map(({ label, alumni }) => ({ label, alumni }));
}

export type HomepageStory = {
  kind: "quote" | "summary";
  text: string;
  name: string;
  role: string;
  pronoun?: "she" | "he" | "they";
};

/** Homepage "In their words": alumni with a story and "Show on the homepage" on (max 3, newest class first). */
export async function getHomepageStories(): Promise<HomepageStory[]> {
  const groups = await getAlumniByClass();
  return groups
    .flatMap((group) => group.alumni)
    .filter((person) => person.featuredOnHomepage && person.story?.text?.trim())
    .slice(0, 3)
    .map((person) => ({
      kind: person.story?.type === "summary" ? "summary" : "quote",
      text: person.story!.text!.trim(),
      name: person.name,
      role: "JCTEF Alumni",
      ...(person.story?.pronoun ? { pronoun: person.story.pronoun } : {}),
    }));
}

/* -------------------------------------------------------------------------- */
/* Team, FAQs, highlights                                                     */
/* -------------------------------------------------------------------------- */

export type CmsTeamMember = {
  name: string;
  role: string;
  location: string;
  bio?: string | null;
  linkedin?: string | null;
  photo?: CmsImage | null;
};

export async function getTeam(): Promise<CmsTeamMember[]> {
  "use cache";
  cacheTag(typeTag("teamMember"));
  cacheLife("hours");
  return load<CmsTeamMember[]>("the team", TEAM_QUERY);
}

export type CmsFaq = { question: string; answer: PortableTextBlock[]; linkLabel?: string | null; linkUrl?: string | null };

export async function getFaqs(): Promise<CmsFaq[]> {
  "use cache";
  cacheTag(typeTag("faq"));
  cacheLife("hours");
  return load<CmsFaq[]>("FAQs", FAQS_QUERY);
}

export type CmsHighlight = {
  title: string;
  initiative: string;
  dateLabel: string;
  location: string;
  description: string;
  images: CmsImage[];
};

/** Highlights ticked for a page, in the order set in the Studio. */
export async function getHighlights(page: "institute" | "programmes"): Promise<CmsHighlight[]> {
  "use cache";
  cacheTag(typeTag("highlight"));
  cacheLife("hours");
  const rows = await load<CmsHighlight[]>("highlights", HIGHLIGHTS_QUERY, { page });
  return rows.map((row) => ({ ...row, images: (row.images ?? []).filter((image) => image?.asset) }));
}
