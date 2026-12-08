import Link from "next/link";
import { PortableText, type PortableTextBlock, type PortableTextComponents } from "next-sanity";
import { Image as SanityImage, type SanityImageObject } from "next-sanity/image";

/** javascript:, vbscript: and data: links, however they're disguised. */
function isUnsafeUrl(url: string) {
  return /^(javascript|vbscript|data):/i.test(url.replace(/[\u0000- \u007f-\u009f]/g, ""));
}

/** The 11-character video ID from youtube.com/watch?v=, /embed/, /shorts/ or youtu.be/ links. */
export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    const id =
      host === "youtu.be"
        ? u.pathname.slice(1)
        : host === "youtube.com" || host === "youtube-nocookie.com"
          ? (u.searchParams.get("v") ?? u.pathname.match(/^\/(embed|shorts)\/([\w-]+)/)?.[2] ?? "")
          : "";
    return /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

type BodyImage = SanityImageObject & {
  alt?: string;
  caption?: string;
  asset: { metadata?: { dimensions?: { width: number; height: number } } };
};

const components: PortableTextComponents = {
  marks: {
    // Same rules as blog links before: internal links use next/link,
    // external ones open in a new tab and say so to screen readers.
    link: ({ value, children }) => {
      const href = String(value?.href ?? "");
      if (!href || isUnsafeUrl(href)) return <>{children}</>;
      if (href.startsWith("/") && !href.startsWith("//")) return <Link href={href}>{children}</Link>;
      if (href.startsWith("#") || href.startsWith("mailto:")) return <a href={href}>{children}</a>;
      return (
        <a href={href} target="_blank" rel="noopener noreferrer">
          {children}
          <span className="visually-hidden"> (opens in a new tab)</span>
        </a>
      );
    },
  },
  types: {
    image: ({ value }: { value: BodyImage }) => {
      if (!value?.asset) return null;
      const size = value.asset.metadata?.dimensions;
      return (
        <figure className="grid gap-2">
          <SanityImage
            src={value}
            alt={value.alt ?? ""}
            {...(size ? { width: size.width, height: size.height } : { width: 1360 })}
            sizes="(min-width: 768px) 680px, 100vw"
            className="h-auto w-full rounded-brutal border-(length:--border-w) border-ink"
          />
          {value.caption && <figcaption className="text-small text-ink-muted">{value.caption}</figcaption>}
        </figure>
      );
    },
    youtube: ({ value }: { value: { url?: string; title?: string } }) => {
      const id = youtubeId(value?.url ?? "");
      if (!id) return null;
      return (
        <div className="relative aspect-video w-full overflow-hidden rounded-brutal border-(length:--border-w) border-ink">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}`}
            title={value.title || "YouTube video"}
            loading="lazy"
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 size-full"
          />
        </div>
      );
    },
  },
};

/** A Sanity post's text, styled by .prose-jctef on the wrapper. */
export function PostBody({ value }: { value: PortableTextBlock[] }) {
  return <PortableText value={value} components={components} onMissingComponent={false} />;
}
