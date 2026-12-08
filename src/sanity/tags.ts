/**
 * Next.js cache tags for Sanity content. Cached reads (src/lib/blog.ts,
 * src/lib/cms.ts) tag themselves with these; the webhook route
 * (src/app/api/revalidate/route.ts) expires them when something is
 * published, changed or unpublished.
 */
export const POSTS_TAG = "sanity:posts";
export const postTag = (slug: string) => `sanity:post:${slug}`;

/** Document types whose pages refresh as a whole when any of them changes. */
export const CONTENT_TYPES = ["event", "alumni", "cohort", "teamMember", "faq", "highlight", "siteSettings"] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];
export const typeTag = (type: ContentType) => `sanity:${type}`;
