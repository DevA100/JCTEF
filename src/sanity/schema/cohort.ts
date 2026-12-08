import { ProjectsIcon } from "@sanity/icons/Projects";
import { defineField, defineType } from "sanity";

export const cohort = defineType({
  name: "cohort",
  title: "Cohort",
  type: "document",
  icon: ProjectsIcon,
  fields: [
    defineField({
      name: "number",
      title: "Cohort number",
      type: "number",
      description: "1 for the first cohort, 2 for the next, and so on.",
      validation: (rule) => [rule.required(), rule.integer(), rule.min(1)],
    }),
    defineField({
      name: "label",
      title: "Class name",
      type: "string",
      description:
        "Shown on the alumni tabs, e.g. \"Class of 2026\". Cohorts with the same class name share a tab. Tabs only appear once there's more than one class.",
      validation: (rule) => [rule.required(), rule.max(30)],
    }),
    defineField({ name: "startDate", title: "Start date", type: "date", validation: (rule) => rule.required() }),
    defineField({
      name: "endDate",
      title: "End date",
      type: "date",
      description: "The newest class (latest end date) is shown first.",
      validation: (rule) =>
        rule.required().custom((value, context) => {
          const start = context.document?.startDate as string | undefined;
          return !value || !start || value >= start ? true : "The end must be after the start.";
        }),
    }),
    defineField({
      name: "format",
      title: "Format",
      type: "string",
      description: "e.g. \"Online, with a Lagos chapter meetup\".",
      validation: (rule) => rule.max(80),
    }),
    defineField({ name: "summary", title: "Summary", type: "text", rows: 3, validation: (rule) => rule.max(400) }),
  ],
  orderings: [{ title: "Newest first", name: "numberDesc", by: [{ field: "number", direction: "desc" }] }],
  preview: {
    select: { number: "number", label: "label", start: "startDate", end: "endDate" },
    prepare: ({ number, label, start, end }) => ({ title: `Cohort ${number ?? "?"}`, subtitle: [label, start && end ? `${start} to ${end}` : ""].filter(Boolean).join(" · ") }),
  },
});
