import type { ReactNode } from "react";
import { Baloo_2, Bricolage_Grotesque } from "next/font/google";
import { AnalyticsClicks } from "@/components/analytics/analytics-clicks";
import { ConsentBanner } from "@/components/analytics/consent-banner";
import { BackToTop } from "@/components/layout/back-to-top";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { site } from "@/lib/content";
import { getResetRegistrationUrls } from "@/lib/events";
import "@/app/globals.css";

// Cruise UI type: Baloo 2 for display, Bricolage Grotesque for body text.
const baloo = Baloo_2({
  variable: "--font-baloo",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
});

/** Organization structured data for search engines. */
const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "NGO",
  name: site.shortName,
  alternateName: site.name,
  legalName: site.name,
  url: site.url,
  logo: `${site.url}/images/jctef-logo.png`,
  email: site.email,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Lekki",
    addressRegion: "Lagos",
    addressCountry: "NG",
  },
  sameAs: site.socials.map((s) => s.href),
  identifier: {
    "@type": "PropertyValue",
    propertyID: "CAC registration number (Nigeria)",
    value: `${site.registration.label} ${site.registration.number}`,
  },
};

/**
 * The whole public-site page: fonts, stylesheet, header, footer, cookie
 * banner and analytics. Used by the site's root layout, app/(site)/layout.tsx,
 * and by the site-wide 404 page, app/global-not-found.tsx. Sanity Studio at
 * /studio has its own root layout without any of this.
 */
export async function SiteDocument({ children }: { children: ReactNode }) {
  // RESET registration links (from the events in the Studio), for analytics.
  const resetUrls = await getResetRegistrationUrls();
  return (
    <html lang="en-GB" data-scroll-behavior="smooth" className={`${baloo.variable} ${bricolage.variable}`}>
      <body className="cruise flex min-h-dvh flex-col antialiased" data-corners="soft">
        {/* Focus target for "Back to top". */}
        <div id="top" tabIndex={-1} className="outline-none" />
        <a href="#main" className="skip-link brutal on-primary px-4 py-3 font-bold">
          Skip to main content
        </a>
        {/* Early in the page so keyboard and screen reader users meet it first. */}
        <ConsentBanner />
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <BackToTop />
        <AnalyticsClicks
          donateUrl={site.donateUrl}
          resetUrls={resetUrls}
        />
        <script
          type="application/ld+json"
          // Escape "<" so the JSON can never close the script tag (Next.js JSON-LD guide).
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c") }}
        />
      </body>
    </html>
  );
}
