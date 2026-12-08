import { UsersIcon } from "@sanity/icons/Users";
import { orderRankField, orderRankOrdering } from "@sanity/orderable-document-list";
import { defineField, defineType } from "sanity";
import { imageWithAlt } from "./fields";

export const FEATURED_STORIES_MAX = 3;

export const alumni = defineType({
  name: "alumni",
  title: "Alumni",
  type: "document",
  icon: UsersIcon,
  orderings: [orderRankOrdering],
  fields: [
    orderRankField({ type: "alumni" }),
    defineField({ name: "name", title: "Full name", type: "string", validation: (rule) => [rule.required(), rule.max(80)] }),
    defineField({
      name: "profession",
      title: "What they do",
      type: "string",
      description: "e.g. \"Data Analyst\" or \"Fashion Designer\".",
      validation: (rule) => [rule.required(), rule.max(90)],
    }),
    defineField({
      name: "location",
      title: "Where they're based",
      type: "string",
      description: "Town and state, e.g. \"Uyo, Akwa Ibom\".",
      validation: (rule) => [rule.required(), rule.max(60)],
    }),
    imageWithAlt({
      name: "photo",
      title: "Photo",
      description:
        "A head-and-shoulders photo. It's cropped to a square: set the hotspot (the crop icon) on their face. Only with their consent. Without a photo, their initials are shown.",
      altExample: "Blessing Ibanga Udofia, JCTEF alumni",
    }),
    defineField({
      name: "cohort",
      title: "Cohort",
      type: "reference",
      to: [{ type: "cohort" }],
      description: "The cohort they graduated from.",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "story",
      title: "Their story",
      type: "object",
      description: "Optional. What they said, or what they gained, for the homepage.",
      options: { collapsible: true, collapsed: false },
      fields: [
        defineField({
          name: "type",
          title: "Type",
          type: "string",
          description: "\"Their own words\" shows in quotation marks. \"What they gained\" is written about them, so it's never shown as a quote.",
          options: {
            list: [
              { title: "Their own words (a quote)", value: "quote" },
              { title: "What they gained (a summary)", value: "summary" },
            ],
            layout: "radio",
          },
          initialValue: "quote",
        }),
        defineField({
          name: "pronoun",
          title: "Pronoun for the heading",
          type: "string",
          description: "For summaries: the heading reads \"What she gained\", \"What he gained\" or \"What they gained\".",
          options: { list: ["she", "he", "they"], layout: "radio", direction: "horizontal" },
          hidden: ({ parent }) => parent?.type !== "summary",
        }),
        defineField({
          name: "text",
          title: "Text",
          type: "text",
          rows: 4,
          description: "Only with their approval. Keep it to two or three sentences.",
          validation: (rule) => rule.max(400),
        }),
      ],
    }),
    defineField({
      name: "featuredOnHomepage",
      title: "Show their story on the homepage",
      type: "boolean",
      description: `The homepage shows up to ${FEATURED_STORIES_MAX} stories ("In their words").`,
      initialValue: false,
      validation: (rule) =>
        rule.custom(async (value, context) => {
          if (!value) return true;
          const story = (context.document?.story ?? {}) as { text?: string };
          if (!story.text?.trim()) return "Add their story above first.";
          const id = String(context.document?._id ?? "").replace(/^drafts\./, "");
          const others = await context
            .getClient({ apiVersion: "2026-03-01" })
            .fetch<number>(
              `count(*[_type == "alumni" && featuredOnHomepage == true && !(_id in path("drafts.**")) && _id != $id])`,
              { id },
            );
          return others < FEATURED_STORIES_MAX
            ? true
            : `${FEATURED_STORIES_MAX} stories are already on the homepage. Switch one of them off first.`;
        }),
    }),
  ],
  preview: {
    select: { title: "name", subtitle: "profession", media: "photo", featured: "featuredOnHomepage" },
    prepare: ({ title, subtitle, media, featured }) => ({ title, subtitle: featured ? `★ On the homepage · ${subtitle}` : subtitle, media }),
  },
});
