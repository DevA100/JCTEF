"use client";

/**
 * Sanity Studio, embedded in the website at jctef.org/studio
 * (src/app/(studio)/studio/[[...tool]]/page.tsx). Blog posts, events, alumni,
 * cohorts, team, FAQs, highlights and the homepage's site settings.
 * Relative imports only: the Sanity CLI reads this file too, without
 * Next.js's "@/" alias.
 */
import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { dataset, projectId } from "./src/sanity/env";
import { schemaTypes, SINGLETONS } from "./src/sanity/schema";
import { structure } from "./src/sanity/structure";
import { StudioIcon } from "./src/sanity/studio/studio-icon";

export default defineConfig({
  name: "default",
  title: "JCTEF",
  icon: StudioIcon,
  basePath: "/studio",
  projectId,
  dataset,
  plugins: [structureTool({ structure })],
  schema: {
    types: schemaTypes,
    // Site settings has exactly one document: no "create new" for it.
    templates: (templates) => templates.filter(({ schemaType }) => !SINGLETONS.includes(schemaType)),
  },
  document: {
    // …and it can't be duplicated or deleted.
    actions: (actions, { schemaType }) =>
      SINGLETONS.includes(schemaType)
        ? actions.filter(({ action }) => action && ["publish", "discardChanges", "restore"].includes(action))
        : actions,
  },
});
