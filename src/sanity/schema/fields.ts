import { defineField } from "sanity";

/** Alt text, required on every image in the Studio. */
export const altField = (example: string) =>
  defineField({
    name: "alt",
    title: "Alt text",
    type: "string",
    description: `Describe the picture for people who can't see it (screen readers read this aloud). For example: "${example}". Don't start with "Image of".`,
    validation: (rule) => [rule.required().error("Add alt text: describe what the picture shows."), rule.max(300)],
  });

/** A picture with hotspot (the part that stays in frame when cropped) and alt text. */
export const imageWithAlt = ({
  name,
  title,
  description,
  altExample,
}: {
  name: string;
  title: string;
  description: string;
  altExample: string;
}) =>
  defineField({
    name,
    title,
    type: "image",
    description,
    options: { hotspot: true },
    fields: [altField(altExample)],
  });

/** An https:// link, or a page on this site starting with "/" (e.g. /contact or /#newsletter). */
export const linkOrPath = (value: unknown) =>
  value === undefined ||
  value === "" ||
  (typeof value === "string" && (/^https:\/\/[^\s]+$/i.test(value) || /^\/(?!\/)[^\s]*$/.test(value)))
    ? true
    : 'Use a full https:// address, or a page on this site starting with "/" (e.g. /contact).';
