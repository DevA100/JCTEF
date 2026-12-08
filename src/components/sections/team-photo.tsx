"use client";

import { Image as SanityImage } from "next-sanity/image";
import { useState } from "react";
import type { CmsImage } from "@/lib/cms";

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

/**
 * Square photo of a person (team members, alumni). Sanity's image CDN crops
 * it square around the hotspot set in the Studio (on the face), so every
 * photo matches whatever its size or format. If the photo is missing or
 * fails to load, the person's initials are shown in the same square instead.
 */
export function TeamPhoto({
  image,
  name,
  alt,
  sizes = "(min-width: 1024px) 380px, (min-width: 640px) 45vw, 50vw",
}: {
  image?: CmsImage | null;
  name: string;
  alt: string;
  /** How wide the photo is shown, for next/image to pick a size. */
  sizes?: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative aspect-square overflow-hidden bg-tint">
      {image?.asset && !failed ? (
        // 480 × 480: every size in the srcset is a square crop around the hotspot.
        <SanityImage
          src={image}
          alt={alt}
          width={480}
          height={480}
          loading="lazy"
          sizes={sizes}
          className="absolute inset-0 size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div role="img" aria-label={alt} className="grid size-full place-items-center">
          <span aria-hidden="true" className="font-display text-[clamp(2.5rem,10vw,4.5rem)] font-extrabold text-success">
            {initials(name)}
          </span>
        </div>
      )}
    </div>
  );
}
