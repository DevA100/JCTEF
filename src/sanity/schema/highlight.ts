import { StarIcon } from "@sanity/icons/Star";
import { orderRankField, orderRankOrdering } from "@sanity/orderable-document-list";
import { defineArrayMember, defineField, defineType } from "sanity";
import { programmes } from "../../lib/content";
import { altField } from "./fields";

/** Where a highlight can appear. */
export const HIGHLIGHT_PAGES = [
  { title: "Institute page", value: "institute" },
  { title: "Programmes page", value: "programmes" },
] as const;

export const highlight = defineType({
  name: "highlight",
  title: "Highlight",
  type: "document",
  icon: StarIcon,
  orderings: [orderRankOrdering],
  fields: [
    orderRankField({ type: "highlight", newItemPosition: "before" }),
    defineField({
      name: "title",
      title: "Title",
      type: "string",
      description: "e.g. \"Our first meetup: The Tech Paragon Lagos Chapter\".",
      validation: (rule) => [rule.required(), rule.max(90)],
    }),
    defineField({
      name: "initiative",
      title: "Initiative",
      type: "string",
      description: "Which programme or initiative it belongs to. On the Programmes page it appears inside that initiative's section.",
      options: { list: programmes.initiatives.map((item) => ({ title: item.title, value: item.id })) },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "dateLabel",
      title: "When",
      type: "string",
      description: "As it should read, e.g. \"April 2026\".",
      validation: (rule) => [rule.required(), rule.max(30)],
    }),
    defineField({
      name: "location",
      title: "Where",
      type: "string",
      description: "e.g. \"Lagos, Nigeria\".",
      validation: (rule) => [rule.required(), rule.max(60)],
    }),
    defineField({
      name: "description",
      title: "Description",
      type: "text",
      rows: 3,
      validation: (rule) => [rule.required(), rule.max(400)],
    }),
    defineField({
      name: "images",
      title: "Photos",
      type: "array",
      description: "Landscape photos work best. They're shown as 4:3 tiles, side by side, and open larger when clicked.",
      of: [
        defineArrayMember({
          type: "image",
          title: "Photo",
          options: { hotspot: true },
          fields: [altField("Members of The Tech Paragon at their first meetup in Lagos")],
        }),
      ],
      validation: (rule) => [rule.required().min(1), rule.max(6)],
    }),
    defineField({
      name: "showOn",
      title: "Show on",
      type: "array",
      description: "Tick every page it should appear on.",
      of: [defineArrayMember({ type: "string" })],
      options: { list: [...HIGHLIGHT_PAGES], layout: "grid" },
      validation: (rule) => rule.required().min(1).error("Choose at least one page."),
    }),
  ],
  preview: {
    select: { title: "title", date: "dateLabel", showOn: "showOn", media: "images.0" },
    prepare: ({ title, date, showOn, media }) => ({
      title,
      subtitle: [date, (showOn as string[] | undefined)?.map((v) => HIGHLIGHT_PAGES.find((p) => p.value === v)?.title).join(", ")]
        .filter(Boolean)
        .join(" · "),
      media,
    }),
  },
});
