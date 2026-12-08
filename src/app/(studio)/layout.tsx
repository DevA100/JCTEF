/**
 * Root layout for Sanity Studio at /studio: none of the public site's header,
 * footer, stylesheet, cookie banner or analytics. The site's own root layout
 * is app/(site)/layout.tsx. /studio gets its own security headers
 * (security-headers.mjs) and is never indexed.
 */
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
