import { CalendarIcon } from "@sanity/icons/Calendar";
import { defineField, defineType } from "sanity";
import { imageWithAlt, linkOrPath } from "./fields";

const LAGOS = { displayTimeZone: "Africa/Lagos", allowTimeZoneSwitch: false, timeStep: 15 };

export const event = defineType({
  name: "event",
  title: "Event",
  type: "document",
  icon: CalendarIcon,
  fields: [
    defineField({ name: "title", title: "Title", type: "string", validation: (rule) => [rule.required(), rule.max(90)] }),
    defineField({
      name: "slug",
      title: "Short name",
      type: "slug",
      description: "Click \"Generate\". Used inside the page. Start it with \"reset\" for RESET retreats, so registrations are counted in analytics.",
      options: { source: "title", maxLength: 80 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "tagline",
      title: "Tagline",
      type: "string",
      description: "Optional line under the title, e.g. \"Reflect. Recalibrate. Rebuild.\"",
      validation: (rule) => rule.max(80),
    }),
    defineField({
      name: "dateToBeAnnounced",
      title: "Date to be announced",
      type: "boolean",
      description: "Switch on if there's no date yet. The event then shows as \"to be announced\" until you add one, and never disappears by itself.",
      initialValue: false,
    }),
    defineField({
      name: "toBeAnnouncedText",
      title: "Text instead of the date",
      type: "string",
      description: "Shown when the date is to be announced, e.g. \"Dates to be announced\".",
      initialValue: "Date to be announced",
      hidden: ({ document }) => !document?.dateToBeAnnounced,
      validation: (rule) => rule.max(40),
    }),
    defineField({
      name: "startDateTime",
      title: "Starts",
      type: "datetime",
      description: "Date and time in Lagos time (WAT). The homepage counts down to the first upcoming event.",
      options: LAGOS,
      hidden: ({ document }) => Boolean(document?.dateToBeAnnounced),
      validation: (rule) =>
        rule.custom((value, context) =>
          context.document?.dateToBeAnnounced || value ? true : "Add the start, or switch on \"Date to be announced\".",
        ),
    }),
    defineField({
      name: "endDateTime",
      title: "Ends",
      type: "datetime",
      description: "When it finishes (Lagos time). The event disappears from the site once this has passed; without an end, at the end of the start day.",
      options: LAGOS,
      hidden: ({ document }) => Boolean(document?.dateToBeAnnounced),
      validation: (rule) =>
        rule.custom((value, context) => {
          const start = context.document?.startDateTime as string | undefined;
          return !value || !start || value > start ? true : "The end must be after the start.";
        }),
    }),
    defineField({
      name: "area",
      title: "Area",
      type: "string",
      description: "General area, e.g. \"Lekki, Lagos\". Shown when there's no venue yet.",
      validation: (rule) => [rule.required(), rule.max(60)],
    }),
    defineField({
      name: "venue",
      title: "Venue",
      type: "string",
      description: "Full venue, e.g. \"Lekki Conservation Centre, Lekki, Lagos\". Gets a \"Get directions\" link to Google Maps.",
      validation: (rule) => rule.max(120),
    }),
    defineField({
      name: "venueConfirmed",
      title: "Venue confirmed",
      type: "boolean",
      description: "Leave off until the venue is final: the site shows a \"subject to change\" note under it.",
      initialValue: false,
    }),
    defineField({
      name: "description",
      title: "Description",
      type: "text",
      rows: 3,
      description: "One or two sentences about the event.",
      validation: (rule) => [rule.required(), rule.max(300)],
    }),
    imageWithAlt({
      name: "poster",
      title: "Poster or photo",
      description: "Optional. Shown next to the first upcoming event. A portrait poster works well.",
      altExample: "RESET 2027 poster: JCTEF Annual Retreat, 12 December 2026, 11am to 5pm WAT, Lagos",
    }),
    defineField({
      name: "registrationLabel",
      title: "Button text",
      type: "string",
      description: "e.g. \"Register for RESET 2027\" or \"Ask about the next cohort\".",
      validation: (rule) =>
        [rule.max(40), rule.custom((value, context) => (!context.document?.registrationUrl || value ? true : "Add the button text."))],
    }),
    defineField({
      name: "registrationUrl",
      title: "Button link",
      type: "string",
      description: "Registration page (https://…) or a page on this site starting with \"/\", e.g. /contact.",
      validation: (rule) => rule.custom(linkOrPath),
    }),
    defineField({
      name: "secondaryCtaLabel",
      title: "Second button text",
      type: "string",
      description: "Optional second button, e.g. \"Programme details\".",
      validation: (rule) =>
        [rule.max(40), rule.custom((value, context) => (!context.document?.secondaryCtaUrl || value ? true : "Add the button text."))],
    }),
    defineField({
      name: "secondaryCtaUrl",
      title: "Second button link",
      type: "string",
      validation: (rule) => rule.custom(linkOrPath),
    }),
  ],
  orderings: [{ title: "Date", name: "startAsc", by: [{ field: "startDateTime", direction: "asc" }] }],
  preview: {
    select: { title: "title", start: "startDateTime", tba: "dateToBeAnnounced", media: "poster" },
    prepare: ({ title, start, tba, media }) => ({
      title,
      subtitle: tba || !start ? "Date to be announced" : new Date(start).toLocaleString("en-GB", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" }),
      media,
    }),
  },
});
