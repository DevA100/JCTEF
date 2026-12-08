"use client";

/**
 * Sanity Studio, embedded in the website at jctef.org/studio
 * (src/app/(studio)/studio/[[...tool]]/page.tsx). Phase 1: blog posts only.
 * Relative imports only: the Sanity CLI reads this file too, without
 * Next.js's "@/" alias.
 */
import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { dataset, projectId } from "./src/sanity/env";
import { schemaTypes } from "./src/sanity/schema";
import { StudioIcon } from "./src/sanity/studio/studio-icon";

export default defineConfig({
  name: "default",
  title: "JCTEF",
  icon: StudioIcon,
  basePath: "/studio",
  projectId,
  dataset,
  plugins: [structureTool()],
  schema: { types: schemaTypes },
});
