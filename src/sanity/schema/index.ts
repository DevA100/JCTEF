import { alumni } from "./alumni";
import { cohort } from "./cohort";
import { event } from "./event";
import { faq } from "./faq";
import { highlight } from "./highlight";
import { post } from "./post";
import { siteSettings } from "./site-settings";
import { teamMember } from "./team-member";

export const schemaTypes = [post, event, alumni, cohort, teamMember, faq, highlight, siteSettings];

/** Types with only one document, opened directly from the sidebar. */
export const SINGLETONS = ["siteSettings"];
