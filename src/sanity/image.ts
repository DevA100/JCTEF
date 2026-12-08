import { createImageUrlBuilder, type SanityImageSource } from "@sanity/image-url";
import { dataset, projectId } from "./env";

const builder = createImageUrlBuilder({ projectId: projectId || "not-configured", dataset });

/** URLs for Sanity images, keeping the crop and hotspot set in the Studio. */
export function urlFor(source: SanityImageSource) {
  return builder.image(source);
}

/** Exactly 1200 × 630 JPG for link previews (some apps don't show WebP or AVIF). */
export function shareImageUrl(source: SanityImageSource): string {
  return urlFor(source).width(1200).height(630).fit("crop").format("jpg").quality(75).url();
}
