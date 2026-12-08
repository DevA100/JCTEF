import { UserIcon } from "@sanity/icons/User";
import { orderRankField, orderRankOrdering } from "@sanity/orderable-document-list";
import { defineField, defineType } from "sanity";
import { imageWithAlt } from "./fields";

export const teamMember = defineType({
  name: "teamMember",
  title: "Team member",
  type: "document",
  icon: UserIcon,
  orderings: [orderRankOrdering],
  fields: [
    orderRankField({ type: "teamMember" }),
    defineField({ name: "name", title: "Full name", type: "string", validation: (rule) => [rule.required(), rule.max(80)] }),
    defineField({
      name: "role",
      title: "Role",
      type: "string",
      description: "e.g. \"Programme Director\".",
      validation: (rule) => [rule.required(), rule.max(90)],
    }),
    defineField({
      name: "location",
      title: "Where they're based",
      type: "string",
      description: "e.g. \"Lagos, Nigeria\".",
      validation: (rule) => [rule.required(), rule.max(60)],
    }),
    imageWithAlt({
      name: "photo",
      title: "Photo",
      description: "A head-and-shoulders photo, cropped to a square: set the hotspot (the crop icon) on their face. Without a photo, their initials are shown.",
      altExample: "Tamunoemi Ibrahim, Programme Director at JCTEF",
    }),
    defineField({
      name: "bio",
      title: "Short bio",
      type: "text",
      rows: 3,
      description: "Optional, up to 200 characters. Not shown on the site yet.",
      validation: (rule) => rule.max(200),
    }),
    defineField({
      name: "linkedin",
      title: "LinkedIn profile",
      type: "url",
      description: "Optional, e.g. https://www.linkedin.com/in/…",
      validation: (rule) => [
        rule.uri({ scheme: ["https"] }).error("Use a full https:// address."),
        rule.custom((v) => (!v || /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\//i.test(v) ? true : "Use a linkedin.com address.")),
      ],
    }),
  ],
  preview: { select: { title: "name", subtitle: "role", media: "photo" } },
});
