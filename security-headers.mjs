/**
 * Security headers for jctef.org: the single source of truth.
 *
 * They're applied in two places, because Netlify serves the site two ways:
 *   - next.config.ts headers(): pages and Server Actions, which Netlify
 *     serves through the Next.js server function. Netlify does not apply
 *     netlify.toml headers to function responses.
 *   - netlify.toml [[headers]]: files Netlify serves straight from its
 *     storage (images in /public, /_next/static, security.txt …).
 * netlify.toml can't import this file, so `npm run check:headers` (run
 * automatically before every build) fails if the two ever differ.
 *
 * Content Security Policy: only what the site actually loads.
 *   - script-src needs 'unsafe-inline': pages are prerendered (static) and
 *     Next.js streams page data in small inline <script> tags. Per-request
 *     nonces would make every page render on each visit instead of being
 *     served from the CDN.
 *   - img-src: our own images (next/image), Cloudinary, and blog images from
 *     Sanity's image CDN (next-sanity/image loads them straight from
 *     cdn.sanity.io). The site never calls Sanity's API from the browser,
 *     so connect-src stays 'self'.
 *   - font-src: self-hosted by next/font.
 *   - Turnstile: script, iframe and checks on challenges.cloudflare.com.
 *   - frame-src YouTube: only for embeds in blog posts (the MDX sanitiser
 *     and the Sanity "YouTube video" block allow no other iframe).
 *   - connect-src/form-action 'self': forms post to our own Server Actions.
 *     Brevo, Google Sheets and the Turnstile check are called from the server.
 */
export const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com https://cdn.sanity.io",
  "font-src 'self'",
  "connect-src 'self' https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com https://www.youtube.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
].join("; ");

/**
 * Enforced (switched from report-only on 2026-11-09 after a clean run with no
 * violations). To go back to report-only while testing a change, use
 * "Content-Security-Policy-Report-Only" here AND in netlify.toml (the build
 * fails until both match).
 */
export const CSP_HEADER = "Content-Security-Policy";

/** @type {{ key: string; value: string }[]} */
export const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: CSP_HEADER, value: csp },
];

/**
 * Sanity Studio at /studio only (the blog editor, for signed-in JCTEF staff).
 * The Studio is a large browser app that talks to Sanity directly, so it
 * needs more than the public site: Sanity's API and CDNs (Sanity's docs:
 * "allowlisting *.sanity.io and *.sanity-cdn.com covers all required
 * domains"), live updates over websockets, workers, and profile pictures
 * from whichever service people sign in with (img-src https:). Everything
 * else stays as strict as the public site. Applied by next.config.ts to
 * /studio and /studio/* only; never in netlify.toml.
 */
export const studioCsp = [
  "default-src 'self'",
  // core.sanity-cdn.com: the Studio's bridge script (loaded by next-sanity's NextStudio).
  "script-src 'self' 'unsafe-inline' https://core.sanity-cdn.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https://*.sanity.io",
  "font-src 'self' data: https://*.sanity.io https://*.sanity-cdn.com",
  "connect-src 'self' https://*.sanity.io wss://*.sanity.io https://*.sanity-cdn.com",
  "frame-src 'self' https://*.sanity.io",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://*.sanity.io",
  "frame-ancestors 'self'",
  "manifest-src 'self'",
].join("; ");

/** @type {{ key: string; value: string }[]} */
export const studioSecurityHeaders = [
  ...securityHeaders.filter((h) => !["Cross-Origin-Opener-Policy", "X-Frame-Options", CSP_HEADER].includes(h.key)),
  // Sign-in can open a window for Google or GitHub.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: CSP_HEADER, value: studioCsp },
  // Never in search results (the page also has <meta name="robots" content="noindex">).
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];
