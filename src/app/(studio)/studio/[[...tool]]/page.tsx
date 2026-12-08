import type { Metadata } from "next";
import { metadata as studioMetadata, NextStudio } from "next-sanity/studio";
import config from "../../../../../sanity.config";
import { sanityConfigured } from "@/sanity/env";

/**
 * Sanity Studio (the blog editor) at jctef.org/studio. Everything is loaded
 * in the browser after sign-in, so the page itself is static (no
 * `dynamic` export: with Cache Components the route prerenders on its own).
 */
export const metadata: Metadata = {
  // noindex, referrer "same-origin" and the Studio's own viewport.
  ...studioMetadata,
  title: "JCTEF Studio",
};
export { viewport } from "next-sanity/studio";

export default function StudioPage() {
  if (!sanityConfigured) {
    return (
      <main style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", maxWidth: "40rem" }}>
        <h1>The JCTEF Studio isn&apos;t set up yet</h1>
        <p>Set NEXT_PUBLIC_SANITY_PROJECT_ID (see docs/editing-the-blog.md and .env.example), then rebuild the site.</p>
      </main>
    );
  }
  return <NextStudio config={config} />;
}
