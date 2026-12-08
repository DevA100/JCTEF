import { defineQuery } from "next-sanity";

/**
 * Published posts only. `perspective: "published"` on the client already
 * leaves drafts out; the ID filter is a second guard, so a draft can never
 * reach the live site even if the client is misconfigured.
 */
const PUBLISHED_POST = `_type == "post" && defined(slug.current) && !(_id in path("drafts.**")) && !(_id in path("versions.**"))`;

/** Image asset fields next/image needs: URL (CDN host and ID), size and blur preview. */
const IMAGE = `{..., asset->{_id, url, metadata{lqip, dimensions{width, height}}}}`;

const POST_FIELDS = `
  title,
  "slug": slug.current,
  publishedAt,
  author,
  excerpt,
  tags,
  coverImage${IMAGE}
`;

export const POSTS_QUERY = defineQuery(`*[${PUBLISHED_POST}] | order(publishedAt desc, _createdAt desc){${POST_FIELDS}}`);

export const POST_SLUGS_QUERY = defineQuery(`*[${PUBLISHED_POST}].slug.current`);

export const POST_QUERY = defineQuery(`*[${PUBLISHED_POST} && slug.current == $slug][0]{
  ${POST_FIELDS},
  body[]{
    ...,
    _type == "image" => ${IMAGE}
  }
}`);

/* -------------------------------------------------------------------------- */
/* Site content (phase 2)                                                     */
/* -------------------------------------------------------------------------- */

/** Published documents of one type (drafts and scheduled versions excluded). */
const PUBLISHED = `!(_id in path("drafts.**")) && !(_id in path("versions.**"))`;

/** The one Site settings document (fixed ID). */
export const SITE_SETTINGS_QUERY = defineQuery(`*[_id == "siteSettings"][0]{
  impactFigures[]{value, label},
  heroSlides[]${IMAGE},
  outreachGallery[]${IMAGE}
}`);

/** Dated events first (soonest first), then "to be announced" ones in the order they were added. */
export const EVENTS_QUERY = defineQuery(`*[_type == "event" && ${PUBLISHED} && defined(slug.current)]
  | order(coalesce(dateToBeAnnounced, false) asc, startDateTime asc, _createdAt asc){
  title,
  "slug": slug.current,
  tagline,
  dateToBeAnnounced,
  toBeAnnouncedText,
  startDateTime,
  endDateTime,
  area,
  venue,
  venueConfirmed,
  description,
  poster${IMAGE},
  registrationLabel,
  registrationUrl,
  secondaryCtaLabel,
  secondaryCtaUrl
}`);

/** In the order set by dragging in the Studio. */
export const ALUMNI_QUERY = defineQuery(`*[_type == "alumni" && ${PUBLISHED}] | order(orderRank){
  name,
  profession,
  location,
  photo${IMAGE},
  story,
  featuredOnHomepage,
  "cohort": cohort->{number, label, startDate, endDate, format, summary}
}`);

export const TEAM_QUERY = defineQuery(`*[_type == "teamMember" && ${PUBLISHED}] | order(orderRank){
  name, role, location, bio, linkedin, photo${IMAGE}
}`);

export const FAQS_QUERY = defineQuery(`*[_type == "faq" && ${PUBLISHED}] | order(orderRank){
  question, answer, linkLabel, linkUrl
}`);

/** Highlights for one page ("institute" or "programmes"), in the order set in the Studio. */
export const HIGHLIGHTS_QUERY = defineQuery(`*[_type == "highlight" && ${PUBLISHED} && $page in showOn] | order(orderRank){
  title, initiative, dateLabel, location, description, images[]${IMAGE}
}`);
