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
