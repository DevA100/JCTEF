/**
 * Sanity settings. The project ID and dataset are public by design (they're
 * in every image URL); no token is used on the website, because the
 * "production" dataset is public and only published posts are read.
 *
 * Without NEXT_PUBLIC_SANITY_PROJECT_ID the blog falls back to the MDX files
 * in content/blog (see src/lib/blog.ts), so the site keeps building until the
 * Sanity project exists. Remove that fallback once the migration is confirmed.
 */
export const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ?? "";
export const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";

/** Pinned so a change to Sanity's API can't change what the site gets back. */
export const apiVersion = "2026-03-01";

export const sanityConfigured = projectId !== "";
