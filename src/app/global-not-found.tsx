import type { Metadata } from "next";
import { SiteDocument } from "@/components/layout/site-document";
import NotFound from "./(site)/not-found";

/**
 * 404 for URLs that match no route at all. Needed because the app has two
 * root layouts (the public site and /studio), so there's no single layout to
 * wrap app/(site)/not-found.tsx in. Pages that call notFound() still use that
 * file inside the site layout. Requires experimental.globalNotFound.
 */
export const metadata: Metadata = {
  title: "Page not found | JCTEF",
  robots: { index: false },
};

export default function GlobalNotFound() {
  return (
    <SiteDocument>
      <NotFound />
    </SiteDocument>
  );
}
