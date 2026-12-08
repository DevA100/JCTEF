import { HelpCircleIcon } from "@sanity/icons/HelpCircle";
import { orderRankField, orderRankOrdering } from "@sanity/orderable-document-list";
import { defineArrayMember, defineField, defineType } from "sanity";
import { linkOrPath } from "./fields";

export const faq = defineType({
  name: "faq",
  title: "FAQ",
  type: "document",
  icon: HelpCircleIcon,
  orderings: [orderRankOrdering],
  fields: [
    orderRankField({ type: "faq" }),
    defineField({
      name: "question",
      title: "Question",
      type: "string",
      description: "As someone would ask it, e.g. \"How do I apply for the next cohort?\"",
      validation: (rule) => [rule.required(), rule.max(120)],
    }),
    defineField({
      name: "answer",
      title: "Answer",
      type: "array",
      description: "Short and direct: two or three sentences. Bold, italic, links and lists work.",
      of: [
        defineArrayMember({
          type: "block",
          styles: [{ title: "Normal", value: "normal" }],
          lists: [
            { title: "Bullets", value: "bullet" },
            { title: "Numbered", value: "number" },
          ],
          marks: {
            decorators: [
              { title: "Bold", value: "strong" },
              { title: "Italic", value: "em" },
            ],
            annotations: [
              defineArrayMember({
                name: "link",
                title: "Link",
                type: "object",
                fields: [
                  defineField({
                    name: "href",
                    title: "Link to",
                    type: "string",
                    description: "https://… or a page on this site starting with /, e.g. /contact.",
                    validation: (rule) => [rule.required(), rule.custom(linkOrPath)],
                  }),
                ],
              }),
            ],
          },
        }),
      ],
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      name: "linkLabel",
      title: "Link under the answer: text",
      type: "string",
      description: "Optional, e.g. \"See the eligibility criteria\".",
      validation: (rule) =>
        [rule.max(60), rule.custom((value, context) => (!context.document?.linkUrl || value ? true : "Add the link text."))],
    }),
    defineField({
      name: "linkUrl",
      title: "Link under the answer: address",
      type: "string",
      description: "A page on this site starting with \"/\" (e.g. /programmes#eligibility) or a full https:// address.",
      validation: (rule) =>
        [rule.custom(linkOrPath), rule.custom((value, context) => (!context.document?.linkLabel || value ? true : "Add the address."))],
    }),
  ],
  preview: { select: { title: "question" } },
});
