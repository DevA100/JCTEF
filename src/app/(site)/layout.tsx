import type { Metadata, Viewport } from "next";
import { SiteDocument } from "@/components/layout/site-document";
import { seo, site } from "@/lib/content";
import { openGraphDefaults, siteUrl, twitterDefaults } from "@/lib/metadata";

export const metadata: Metadata = {
  // Absolute URLs for every preview image and canonical link (previews break
  // with relative URLs). Set NEXT_PUBLIC_SITE_URL=https://jctef.org in production.
  metadataBase: siteUrl,
  title: {
    default: seo.home.title,
    template: `%s | ${site.shortName}`,
  },
  description: seo.home.description,
  // Defaults for pages without their own metadata. Pages use pageMetadata()
  // (src/lib/metadata.ts), which repeats these, since openGraph isn't merged.
  openGraph: { ...openGraphDefaults, url: "/", title: seo.home.title, description: seo.home.description },
  twitter: { ...twitterDefaults, title: seo.home.title, description: seo.home.description },
};

export const viewport: Viewport = {
  themeColor: "#0a1f5c", // brand navy (--deep)
};

/** Root layout for the public site. /studio has its own (app/(studio)/layout.tsx). */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return <SiteDocument>{children}</SiteDocument>;
}
