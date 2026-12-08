/**
 * Next.js cache tags for Sanity content. Cached reads (src/lib/blog.ts) tag
 * themselves with these; the webhook route (src/app/api/revalidate/route.ts)
 * expires them when a post is published, changed or unpublished.
 */
export const POSTS_TAG = "sanity:posts";
export const postTag = (slug: string) => `sanity:post:${slug}`;
