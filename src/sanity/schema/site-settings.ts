import { CogIcon } from "@sanity/icons/Cog";
import { defineArrayMember, defineField, defineType } from "sanity";
import { altField } from "./fields";

/** One document only (the Studio opens it directly): the homepage's figures and photos. */
export const siteSettings = defineType({
  name: "siteSettings",
  title: "Site settings",
  type: "document",
  icon: CogIcon,
  groups: [
    { name: "impact", title: "Impact figures", default: true },
    { name: "hero", title: "Hero slides" },
    { name: "gallery", title: "Outreach gallery" },
  ],
  fields: [
    defineField({
      name: "impactFigures",
      title: "Impact figures",
      type: "array",
      group: "impact",
      description: "The numbers on the homepage, e.g. \"300+\" young people empowered. Up to 4. They count up as people scroll to them.",
      of: [
        defineArrayMember({
          type: "object",
          name: "impactFigure",
          title: "Figure",
          fields: [
            defineField({
              name: "value",
              title: "Number",
              type: "string",
              description: "As it should appear, e.g. \"300+\", \"2\" or \"1+\".",
              validation: (rule) => rule.required().max(10),
            }),
            defineField({
              name: "label",
              title: "What it counts",
              type: "string",
              description: "Short, lower case, e.g. \"young people empowered\".",
              validation: (rule) => rule.required().max(40),
            }),
          ],
          preview: { select: { title: "value", subtitle: "label" } },
        }),
      ],
      validation: (rule) => rule.max(4).error("Up to 4 figures fit on the homepage."),
    }),
    defineField({
      name: "heroSlides",
      title: "Hero slides",
      type: "array",
      group: "hero",
      description:
        "The photos behind the homepage heading, in this order (drag to reorder). 1 to 5 landscape photos, about 1920 × 1080 pixels. Phones show a tall crop, so set the hotspot (the crop icon) on people's faces.",
      of: [
        defineArrayMember({
          type: "image",
          title: "Slide",
          options: { hotspot: true },
          fields: [altField("JCTEF fellows holding a banner at the end-of-programme meetup in Ikeja")],
        }),
      ],
      validation: (rule) => [rule.min(1).error("Add at least one photo."), rule.max(5).error("Up to 5 slides.")],
    }),
    defineField({
      name: "outreachGallery",
      title: "Outreach gallery",
      type: "array",
      group: "gallery",
      description:
        "\"Outreach in action\" on the homepage: exactly 6 landscape photos, in this order (drag to reorder). Tiles are cropped to 4:3 around the hotspot; the full photo opens when clicked.",
      of: [
        defineArrayMember({
          type: "image",
          title: "Photo",
          options: { hotspot: true },
          fields: [
            altField("A facilitator with SS3 students in a classroom, laptops open on the tables"),
            defineField({
              name: "caption",
              title: "Caption",
              type: "string",
              description: "What, where and when, e.g. \"AI training for teachers at Oduduwa College, Osun State, November 2025\".",
              validation: (rule) => rule.required().max(160),
            }),
          ],
        }),
      ],
      validation: (rule) => rule.length(6).error("The gallery needs exactly 6 photos (two rows of three)."),
    }),
  ],
  preview: { prepare: () => ({ title: "Site settings" }) },
});
