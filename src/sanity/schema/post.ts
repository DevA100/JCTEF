import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { PlayIcon } from "@sanity/icons/Play";
import { defineArrayMember, defineField, defineType } from "sanity";
import { ExcerptInput } from "../studio/excerpt-input";
import { EXCERPT_MAX, EXCERPT_MIN } from "./limits";

/** Alt text: required on every image, on the cover and in the text. */
const altField = defineField({
  name: "alt",
  title: "Alt text",
  type: "string",
  description:
    "Describe what the picture shows for people who can't see it (screen readers read this aloud). For example: \"Fellows holding a banner at the Cohort 1 meetup in Ikeja\". Don't start with \"Image of\".",
  validation: (rule) => rule.required().error("Add alt text: describe what the picture shows."),
});

const SAFE_LINK = /^(https?:\/\/|mailto:|\/(?!\/)|#)/i;
const YOUTUBE = /^https:\/\/(www\.)?(youtube\.com\/(watch\?v=|embed\/|shorts\/)|youtu\.be\/)[\w-]{11}/i;

export const post = defineType({
  name: "post",
  title: "Blog post",
  type: "document",
  icon: DocumentTextIcon,
  fields: [
    defineField({
      name: "title",
      title: "Title",
      type: "string",
      description: "The headline, shown on the post, the blog page and in link previews.",
      validation: (rule) => rule.required().error("Add a title."),
    }),
    defineField({
      name: "slug",
      title: "Web address",
      type: "slug",
      description:
        "The end of the post's link: jctef.org/blog/<this>. Click \"Generate\" to make it from the title. Don't change it once the post is published: old links and shares would stop working.",
      options: { source: "title", maxLength: 200 },
      validation: (rule) =>
        rule
          .required()
          .error("Click \"Generate\" to make a web address from the title.")
          .custom((slug) =>
            !slug?.current || /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug.current)
              ? true
              : "Use only lowercase letters, numbers and single hyphens (click \"Generate\").",
          ),
    }),
    defineField({
      name: "publishedAt",
      title: "Date",
      type: "date",
      description: "The date shown on the post. The blog lists the newest first.",
      options: { dateFormat: "D MMMM YYYY" },
      initialValue: () => new Date().toISOString().slice(0, 10),
      validation: (rule) => rule.required().error("Add the date."),
    }),
    defineField({
      name: "author",
      title: "Author",
      type: "string",
      description: "Shown under the title. Leave as \"JCTEF Team\" unless one person wrote it.",
      initialValue: "JCTEF Team",
    }),
    defineField({
      name: "excerpt",
      title: "Excerpt",
      type: "string",
      description: `Short summary shown on the blog page, in Google results and when the link is shared on WhatsApp, LinkedIn or Facebook. ${EXCERPT_MIN}–${EXCERPT_MAX} characters, so apps show it whole.`,
      components: { input: ExcerptInput },
      validation: (rule) => [
        rule.required().error("Add a short summary."),
        rule.min(EXCERPT_MIN).error(`Make it at least ${EXCERPT_MIN} characters.`),
        rule.max(EXCERPT_MAX).error(`Keep it to ${EXCERPT_MAX} characters so it isn't cut off in previews.`),
      ],
    }),
    defineField({
      name: "coverImage",
      title: "Cover image",
      type: "image",
      description:
        "Shown at the top of the post, on the blog page and in link previews. Landscape, at least 1200 pixels wide. Use \"Edit\" (the crop icon) to mark the most important part: phones and link previews crop around it. Without a cover, a JCTEF-branded card with the title is shown.",
      options: { hotspot: true },
      fields: [altField],
      validation: (rule) => rule.warning("Posts look better with a cover image."),
    }),
    defineField({
      name: "tags",
      title: "Tags",
      type: "array",
      description: "A few topics, e.g. \"Transformation Programme\", \"Events\". Press Enter after each one.",
      of: [defineArrayMember({ type: "string" })],
      options: { layout: "tags" },
    }),
    defineField({
      name: "body",
      title: "Text",
      type: "array",
      description:
        "The post itself. Use \"Heading\" and \"Subheading\" for sections (the title is already the main heading).",
      of: [
        defineArrayMember({
          type: "block",
          styles: [
            { title: "Normal", value: "normal" },
            { title: "Heading", value: "h2" },
            { title: "Subheading", value: "h3" },
            { title: "Quote", value: "blockquote" },
          ],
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
                    type: "url",
                    description:
                      "A full address (https://…), a page on this site starting with / (e.g. /institute), or mailto:name@jctef.org.",
                    validation: (rule) =>
                      rule
                        .required()
                        .uri({ scheme: ["http", "https", "mailto"], allowRelative: true })
                        .custom((href) => (!href || SAFE_LINK.test(href) ? true : "Use https://…, /page or mailto:…")),
                  }),
                ],
              }),
            ],
          },
        }),
        defineArrayMember({
          type: "image",
          title: "Picture",
          options: { hotspot: true },
          fields: [
            altField,
            defineField({
              name: "caption",
              title: "Caption",
              type: "string",
              description: "Optional. Shown under the picture, e.g. who, where and when.",
            }),
          ],
        }),
        defineArrayMember({
          name: "youtube",
          title: "YouTube video",
          type: "object",
          icon: PlayIcon,
          fields: [
            defineField({
              name: "url",
              title: "YouTube link",
              type: "url",
              description: "Paste the video's link from YouTube, e.g. https://www.youtube.com/watch?v=…",
              validation: (rule) =>
                rule
                  .required()
                  .custom((url) => (!url || YOUTUBE.test(url) ? true : "Paste a YouTube video link (youtube.com or youtu.be).")),
            }),
            defineField({
              name: "title",
              title: "Video title",
              type: "string",
              description: "What the video is about, for screen readers. E.g. \"Highlights from the Cohort 1 meetup\".",
              validation: (rule) => rule.required().error("Add a short title for the video."),
            }),
          ],
          preview: { select: { title: "title", subtitle: "url" } },
        }),
      ],
    }),
  ],
  orderings: [{ title: "Newest first", name: "publishedAtDesc", by: [{ field: "publishedAt", direction: "desc" }] }],
  preview: {
    select: { title: "title", date: "publishedAt", media: "coverImage" },
    prepare: ({ title, date, media }) => ({ title, subtitle: date, media }),
  },
});
