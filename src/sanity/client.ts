import { createClient } from "next-sanity";
import { apiVersion, dataset, projectId } from "./env";

/**
 * Read-only client for the website. Published content only:
 * - `perspective: "published"` never returns drafts or scheduled versions,
 * - no token, so the API couldn't return drafts even if asked,
 * - and the queries also exclude draft and version IDs (src/sanity/queries.ts).
 *
 * `useCdn: false`: results are cached by Next.js ('use cache' in
 * src/lib/blog.ts), so Sanity is only asked at build time and when the
 * webhook revalidates a post, and then the answer must be fresh.
 */
export const client = createClient({
  projectId: projectId || "not-configured",
  dataset,
  apiVersion,
  useCdn: false,
  perspective: "published",
});
