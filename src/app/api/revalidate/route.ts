import { revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { parseBody } from "next-sanity/webhook";
import { POSTS_TAG, postTag } from "@/sanity/tags";

/**
 * Called by Sanity's "Revalidate blog" webhook whenever a post is published,
 * changed or unpublished (docs/editing-the-blog.md has the setup). Expires
 * only what that post appears in: its own page (and its old address, if the
 * web address changed) and the blog list. The next visitor gets fresh pages.
 *
 * Only requests signed with SANITY_REVALIDATE_SECRET are accepted.
 */
type Payload = { _type?: string; slug?: string | null; previousSlug?: string | null };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function POST(request: NextRequest) {
  const secret = process.env.SANITY_REVALIDATE_SECRET;
  if (!secret) {
    console.error("Revalidation webhook: SANITY_REVALIDATE_SECRET is not set.");
    return Response.json({ message: "Not configured" }, { status: 500 });
  }

  try {
    // true: wait a few seconds so Sanity's API already returns the change.
    const { isValidSignature, body } = await parseBody<Payload>(request, secret, true);
    if (!isValidSignature) return Response.json({ message: "Invalid signature" }, { status: 401 });
    if (body?._type !== "post") return Response.json({ message: "Not a blog post" }, { status: 400 });

    const slugs = [...new Set([body.slug, body.previousSlug])].filter(
      (slug): slug is string => typeof slug === "string" && SLUG.test(slug),
    );
    const tags = [POSTS_TAG, ...slugs.map(postTag)];
    // { expire: 0 }: the next visitor waits for the fresh page instead of
    // seeing the old one once (Next.js's advice for webhooks).
    for (const tag of tags) revalidateTag(tag, { expire: 0 });
    return Response.json({ revalidated: tags });
  } catch (error) {
    console.error("Revalidation webhook failed:", error);
    return Response.json({ message: "Revalidation failed" }, { status: 500 });
  }
}
