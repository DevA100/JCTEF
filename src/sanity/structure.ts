import { orderableDocumentListDeskItem } from "@sanity/orderable-document-list";
import { CalendarIcon } from "@sanity/icons/Calendar";
import { CogIcon } from "@sanity/icons/Cog";
import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { HelpCircleIcon } from "@sanity/icons/HelpCircle";
import { ProjectsIcon } from "@sanity/icons/Projects";
import { StarIcon } from "@sanity/icons/Star";
import { UserIcon } from "@sanity/icons/User";
import { UsersIcon } from "@sanity/icons/Users";
import type { StructureResolver } from "sanity/structure";

/**
 * The Studio sidebar: Blog posts · Events · Alumni · Cohorts · Team · FAQs ·
 * Highlights · Site settings. Alumni, Team, FAQs and Highlights can be
 * dragged into order. Site settings opens its one document directly.
 */
export const structure: StructureResolver = (S, context) =>
  S.list()
    .title("JCTEF website")
    .items([
      S.documentTypeListItem("post").title("Blog posts").icon(DocumentTextIcon),
      S.documentTypeListItem("event").title("Events").icon(CalendarIcon),
      orderableDocumentListDeskItem({ type: "alumni", title: "Alumni", icon: UsersIcon, S, context }),
      S.documentTypeListItem("cohort").title("Cohorts").icon(ProjectsIcon),
      orderableDocumentListDeskItem({ type: "teamMember", title: "Team", icon: UserIcon, S, context }),
      orderableDocumentListDeskItem({ type: "faq", title: "FAQs", icon: HelpCircleIcon, S, context }),
      orderableDocumentListDeskItem({ type: "highlight", title: "Highlights", icon: StarIcon, S, context }),
      S.divider(),
      S.listItem()
        .title("Site settings")
        .id("siteSettings")
        .icon(CogIcon)
        .child(S.document().schemaType("siteSettings").documentId("siteSettings").title("Site settings")),
    ]);
