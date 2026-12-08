# JCTEF website

The website of the Jacob Chidimma Transformation and Empowerment Foundation (jctef.org). It is built with Next.js and Cruise UI.

## Run it locally

You need Node.js 22. If you use nvm, run `nvm use` and it reads the version from `.nvmrc`.

```bash
npm install
cp .env.example .env.local   # then fill in the values (see "Email setup" below)
npm run dev                  # http://localhost:3000
```

Before you deploy, check the site with:

```bash
npm run build && npm run lint
```

## Where to edit things

| What | Where |
| --- | --- |
| Events, alumni and cohorts, homepage stories, the team, FAQs, highlights, impact figures, hero slides, outreach gallery | The JCTEF Studio at [jctef.org/studio](https://jctef.org/studio) (see [docs/editing-content.md](docs/editing-content.md)) |
| Blog posts | The JCTEF Studio (see [docs/editing-the-blog.md](docs/editing-the-blog.md)). Until Sanity is set up: `content/blog/<slug>.mdx` |
| Page text, headings, programme descriptions, contact details, social links | `src/lib/content.ts` |
| Images used in code (logo, placeholders, local blog covers) | `public/images/` |

The items above that used to be in `src/lib/content.ts` (events, alumni, team, FAQs, hero slides …) are still there until the Sanity migration is confirmed, but **the site no longer reads them**. Edit them in the Studio.

**Blog posts.** Posts are written in Sanity Studio at `/studio`. See "Blog (Sanity)" below to set it up, and [docs/editing-the-blog.md](docs/editing-the-blog.md) for the team's guide. Until `NEXT_PUBLIC_SANITY_PROJECT_ID` is set, the blog still reads the MDX files in `content/blog/`: copy an existing `.mdx` file, change its frontmatter and text, and the file name becomes the web address.

## Email setup (Brevo)

The contact form and the newsletter both use Brevo. You do the setup once, then add the details to the hosting environment.

### 1. Create the Brevo account

Sign up at <https://www.brevo.com> using **info@jctef.org**. Then everyone on the team can recover the account, not only the person who set it up.

### 2. Verify the jctef.org domain

1. In Brevo, open **Settings → Senders, domains & dedicated IPs → Domains** and click **Add a domain**. Enter `jctef.org`.
2. Brevo lists DNS records: a Brevo code, DKIM and DMARC. Add each one in the DNS settings wherever jctef.org is registered.
3. Click **Verify** and wait until every record shows a tick. This can take a few hours.
4. Under **Senders**, add a sender on that domain, for example `info@jctef.org` named "JCTEF website". This is the `CONTACT_FROM_EMAIL`.

Until the domain is verified, contact form emails may be rejected or end up in spam.

### 3. Create the newsletter list

1. Go to **Contacts → Lists → Create a list** and name it, for example "JCTEF newsletter".
2. Note the number in the list's **ID** column. This is the `BREVO_LIST_ID`.

**Double opt-in.** Subscribers confirm their email address before they're added to the list. The confirmation email's HTML is kept in this repo at `emails/brevo/confirm-subscription.html`. Follow `emails/brevo/README.md` to paste it into Brevo, tag it `optin`, activate it and copy its ID into `BREVO_DOI_TEMPLATE_ID`. After confirming, subscribers land on `/newsletter/confirmed`.

### 4. Generate the API key

Go to **Settings → SMTP & API → API keys → Generate a new API key**. Give it the **Contacts** and **Transactional email** permissions, and turn off **Authorised IPs** blocking (Security → Authorised IPs), because hosting providers don't use fixed addresses. Name it "jctef.org website" and copy it straight away, because Brevo shows it only once. This is the `BREVO_API_KEY`.

Treat the key like a password:

- don't email it
- don't paste it in chat
- never commit it to git

### 5. Add the environment variables

`.env.example` lists every variable with a short explanation.

- **On your computer:** copy it to `.env.local` and fill in the values. `.env.local` is ignored by git.
- **In production:** open your hosting provider's project settings (on Vercel: **Settings → Environment Variables**), add the same variables, then redeploy.

| Variable | Example | Used by |
| --- | --- | --- |
| `BREVO_API_KEY` | `xkeysib-…` | Contact form and newsletter |
| `CONTACT_TO_EMAIL` | `info@jctef.org` | Contact form: where messages arrive |
| `CONTACT_FROM_EMAIL` | `info@jctef.org` | Contact form: the verified sender |
| `BREVO_LIST_ID` | `3` | Newsletter |
| `BREVO_DOI_TEMPLATE_ID` | `5` | Newsletter confirmation email |
| `NEXT_PUBLIC_SITE_URL` | `https://jctef.org` (`http://localhost:3000` locally) | Link back to the site after confirming |

When someone replies to a contact form email, the reply goes to the visitor, because the visitor's address is set as reply-to.

Both forms have two kinds of spam protection:

- a hidden "honeypot" field that bots fill in and people don't see
- a limit of 5 submissions per visitor every 15 minutes

## Blog (Sanity)

Blog posts live in [Sanity](https://www.sanity.io), and the team edits them in **Sanity Studio**, which is built into the site at `/studio`. This is phase 1: only the blog is in Sanity. Everything else is still in `src/lib/content.ts`.

### How it fits together

| What | Where |
| --- | --- |
| Studio config (title "JCTEF", logo, `/studio`) | `sanity.config.ts`, `sanity.cli.ts` |
| The post schema (fields, help text, validation) | `src/sanity/schema/post.ts` |
| Studio page and its own root layout (no site header, CSS or analytics) | `src/app/(studio)/` |
| The public site's pages and root layout | `src/app/(site)/` |
| Sanity client, queries and image URLs | `src/sanity/` |
| Reading posts (Sanity, or MDX until it's set up) | `src/lib/blog.ts` |
| Rendering post text (Portable Text) | `src/components/blog/post-body.tsx` |
| Webhook that refreshes pages when a post changes | `src/app/api/revalidate/route.ts` |
| One-off import of the MDX posts | `scripts/migrate-blog-to-sanity.ts` |

How it works:

- **Static pages.** Pages stay static: every published post is built at deploy time. Reads are cached with Next.js cache tags (`sanity:posts` for the list, `sanity:post:<slug>` for each post).
- **Refreshing after a change.** When a post is published, changed or unpublished, Sanity's webhook calls `/api/revalidate`, which checks the signature and expires only that post's page and the blog list. If a webhook is missed, the cache refreshes on its own after an hour.
- **Drafts never reach the site.** The client reads with the `published` perspective and no token, and the queries also exclude draft IDs.
- **Images.** Blog images come from Sanity's image CDN (`cdn.sanity.io`) through `next-sanity/image`: AVIF or WebP, sized for each screen, and cropped around the hotspot set in the Studio. Link previews use a 1200 × 630 JPG of the cover.
- **Security headers.** `/studio` gets its own, looser headers (`studioSecurityHeaders` in `security-headers.mjs`). It's never indexed (a noindex meta tag plus `X-Robots-Tag`), and analytics don't load there. The public site's CSP only adds `https://cdn.sanity.io` to `img-src`.

### Setting it up (once)

You need Node.js 22.12 or later and admin access to the JCTEF organisation in Sanity.

1. **Log in:** `npx sanity@latest login`
2. **Create the project and its public "production" dataset.** Find the organisation ID in the address bar at sanity.io/manage (`…/organization/<id>`), then:
   ```bash
   npx sanity@latest init --bare --project-name "JCTEF website" --organization <org-id> --dataset production --visibility public
   ```
   It prints the project ID. If you'd rather click: sanity.io/manage → the JCTEF organisation → **Create project**, then add a **public** dataset named `production`. A public dataset means the site needs no read token. Drafts are never public either way.
3. **Add to `.env.local`:** `NEXT_PUBLIC_SANITY_PROJECT_ID=<id>`, `NEXT_PUBLIC_SANITY_DATASET=production`, and `SANITY_REVALIDATE_SECRET=<openssl rand -base64 32>`.
4. **Allow the Studio's addresses (CORS)** to sign in and talk to Sanity:
   ```bash
   export NEXT_PUBLIC_SANITY_PROJECT_ID=<id>
   npx sanity@latest cors add https://jctef.org --credentials
   npx sanity@latest cors add https://www.jctef.org --credentials
   npx sanity@latest cors add http://localhost:3000 --credentials
   ```
5. **Invite editors:** sanity.io/manage → project → **Members**, with the **Editor** role.
6. **Netlify:** add `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET` and `SANITY_REVALIDATE_SECRET` (all contexts), then redeploy. Never add a write token to Netlify.
7. **Webhook:** sanity.io/manage → project → **API** → **Webhooks** → **Create webhook**:

   | Field | Value |
   | --- | --- |
   | Name | Revalidate site |
   | URL | `https://jctef.org/api/revalidate` |
   | Dataset | `production` |
   | Trigger on | Create, Update, Delete |
   | Filter | `_type in ["post", "event", "alumni", "cohort", "teamMember", "faq", "highlight", "siteSettings"]` |
   | Projection | `{_type, "slug": coalesce(after().slug.current, before().slug.current), "previousSlug": before().slug.current}` |
   | Status | Enabled |
   | HTTP method | POST |
   | Drafts | Off (the default: drafts never trigger it) |
   | Secret | the same value as `SANITY_REVALIDATE_SECRET` |

   Posts refresh their own page and the blog list (`previousSlug` means changing a post's web address also clears its old page). Every other type refreshes the pages that show it (cache tag `sanity:<type>`). In the webhook's **attempts log**, a successful call returns `200` with the tags it expired. A `401` means the secret doesn't match.

### Migrating the MDX posts (once)

1. Create a temporary write token: `npx sanity@latest tokens create "Blog migration (delete after)" --role=editor` (with `NEXT_PUBLIC_SANITY_PROJECT_ID` exported as above). Put it in `.env.local` as `SANITY_WRITE_TOKEN`. Never put it on Netlify or commit it.
2. Check first: `npm run migrate:blog -- --dry-run`. Nothing is written; it prints what would happen and what needs a manual check.
3. Migrate: `npm run migrate:blog`. Each post keeps its slug (so URLs and WordPress redirects keep working), and its cover is uploaded to Sanity with its alt text. Running it again creates no duplicates and skips posts already in Sanity. `-- --overwrite` replaces them, which also undoes any Studio edits.
4. Delete the token (`npx sanity@latest tokens delete`) and remove it from `.env.local`.
5. Keep `content/blog` until the migrated posts are checked. Then delete it, along with the MDX fallback in `src/lib/blog.ts`, `src/mdx-components.tsx`, `src/lib/mdx/` and `@next/mdx` (marked `TODO` in `src/lib/blog.ts`). The WordPress redirects in `next.config.ts` no longer depend on those files.

## Site content (Sanity, phase 2)

Events, alumni, cohorts, the team, FAQs, highlights and the homepage's Site settings (impact figures, hero slides, outreach gallery) are edited in the Studio too. The team's guide is [docs/editing-content.md](docs/editing-content.md).

| What | Where |
| --- | --- |
| Schemas (fields, help text, validation) | `src/sanity/schema/` |
| Studio sidebar (order, icons, Site settings opening its one document) | `src/sanity/structure.ts` |
| Queries | `src/sanity/queries.ts` |
| Reading the content (cached, tagged, fails loudly) | `src/lib/cms.ts`, `src/lib/events.ts` |
| One-off import from `content.ts` | `scripts/migrate-content-to-sanity.ts` |

- **Static pages.** Pages stay static. Every read is cached with a tag per type (`sanity:event`, `sanity:alumni`, `sanity:cohort`, `sanity:teamMember`, `sanity:faq`, `sanity:highlight`, `sanity:siteSettings`); the webhook expires only the tag of the type that changed. Events still drop off by themselves within an hour of ending.
- **Fails loudly.** If Sanity can't be reached, or Site settings is missing, the build stops with a message saying so, rather than publishing pages with empty sections. A failed refresh after a publish keeps the last good page.
- **Ordering.** Alumni, Team, FAQs and Highlights are ordered by dragging in the Studio ([@sanity/orderable-document-list](https://www.npmjs.com/package/@sanity/orderable-document-list), field `orderRank`).
- **Images.** All of these come from Sanity's image CDN, cropped around the hotspot: squares for people, 4:3 for gallery tiles, 3:5 (phones) and 16:9 (desktop) for the hero.

### Migrating (once)

Same token as the blog migration (Editor role, in `.env.local` only):

1. `npm run migrate:content -- --dry-run`: checks every document and image, writes nothing.
2. `npm run migrate:content`: creates 30 documents (published) and uploads the images. Fixed IDs, so running it again creates no duplicates and skips documents already in Sanity; `-- --overwrite` replaces them (and undoes Studio edits).
3. Update the webhook's **Filter** to the one in the table above, and rename it "Revalidate site".
4. Build and compare every page with the live site, then deploy. **Migrate before deploying:** without Site settings in Sanity, the build fails on purpose.
5. Delete the token. Once everything is confirmed, the old data in `content.ts` (events, alumni, cohorts, team, FAQs, `heroSlides`, `outreachPhotos`, `home.impact.stats`, the Tech Paragon `highlights`) can be deleted.

## Analytics

The site uses [PostHog](https://posthog.com) (EU Cloud, data stored in the EU) to count visits and see which pages and buttons are used. It's set up in `src/instrumentation-client.ts`; events are sent with `track()` from `src/lib/analytics.ts`, which does nothing if PostHog isn't loaded, so analytics can never break a form or a button.

### Setup

1. Create a PostHog account in the **EU** region and a project for jctef.org.
2. In the project: **Settings → Project → Web analytics**, turn on **Enable cookieless tracking** and save. Without it, PostHog throws away the visits of everyone who hasn't accepted cookies, which is most visitors.
3. Check **Settings → Project → General → IP data capture** is set to discard IPs (the default for EU organisations).
4. On Netlify, add `NEXT_PUBLIC_POSTHOG_KEY` (the project token, starting `phc_`) for the **Production** context only, then redeploy. It's public by design. Deploy previews on `*.netlify.app` can't use the proxy (Netlify changes a header on that domain that PostHog can't read), so leave the variable unset there.

Without `NEXT_PUBLIC_POSTHOG_KEY` (for example on your computer), nothing loads and no cookie banner appears.

The browser never talks to posthog.com: requests go to `jctef.org/k7q2/…`, which Netlify forwards to PostHog (`netlify.toml`), or Next.js does locally (`next.config.ts`). The path comes from `analytics-proxy.mjs`, and the build fails if `netlify.toml` and that file disagree. Because of this, the Content Security Policy needs no PostHog entries.

### Consent

- **Before a visitor chooses, after Decline, and when the browser sends Do Not Track or Global Privacy Control:** cookieless mode. Nothing is stored on the device; PostHog counts visitors with an anonymous hash made on its servers, which can't follow a person from one day to the next.
- **After Accept:** PostHog stores a cookie and some local storage, so returning visitors and whole visits can be recognised.
- The banner at the bottom of the page asks once. The choice is kept in the browser (`jctef-analytics-consent` in localStorage). **Cookie settings** in the footer opens it again. The [privacy page](https://jctef.org/privacy) explains this to visitors; its copy is `privacy` in `src/lib/content.ts` and should be reviewed by the team.

### What's tracked

Page views (including moves between pages without a reload, counted once each), how long people stay, and clicks on links and buttons outside forms (PostHog autocapture), plus these events:

| Event | When | Properties |
| --- | --- | --- |
| `donate_clicked` | Any link to the Flutterwave donate page | `location`: `header`, `menu` (mobile), `hero`, `footer`, or the page (`home`, `get_involved`, `programmes`, …) |
| `volunteer_application_submitted` | The application was sent | `role`, `verified` |
| `partner_enquiry_submitted` | The enquiry was sent | `org_type`, `verified` |
| `contact_message_sent` | The message was sent | `verified` |
| `newsletter_signup_started` | The confirmation email was sent | none |
| `newsletter_confirmed` | Someone opened `/newsletter/confirmed` from that email | none |
| `reset_register_clicked` | A link to the RESET registration page | `location` |
| `cohort_join_clicked` | "Join the next cohort" on `/institute` | none |
| `programme_viewed` | A programme's section reaches the middle of the screen on `/programmes` (once per programme per visit) | `programme` (its name) |
| `blog_post_read` | A reader scrolls past about 75% of a post | `slug` |

`verified` says whether the Cloudflare security check confirmed a person (see the Verified column in the Google Sheet). Form events fire only after the server accepted the form, never for spam caught by the honeypot.

### What isn't tracked

- No names, email addresses, phone numbers or anything typed into a form, ever. Clicks inside forms aren't autocaptured at all.
- No `identify()`: the site has no logins, so visitors stay anonymous.
- Web addresses are cleaned before sending: query parameters that could hold personal data (`email`, `name`, `token`, anything containing `@`, …) are removed.
- No session recordings. They're switched off in code; if they're ever turned on, form fields and all text inside forms are masked.

### Checking that events arrive

1. Open jctef.org in a normal browser window (not a headless or automated one: PostHog drops those as bots).
2. Open the developer tools, **Network** tab, and filter for `k7q2`. You should see requests to `/k7q2/e/` (events) and `/k7q2/flags/` with status `200`.
3. In PostHog, open **Activity** (or **Explore → Events**): your `$pageview` appears within a minute. Click Donate and look for `donate_clicked`.
4. Before you choose in the banner, events show the person as `$posthog_cookieless`. Click **Accept** and the next events have a normal anonymous ID. **Decline** (via Cookie settings) switches back.
5. Nothing showing? Check the variable is set for Production on Netlify and you redeployed, that cookieless tracking is on in the project, that the deploy log says "Processed … redirect rules", and that an ad blocker isn't blocking the page itself.

### Suggested dashboards

- **Weekly overview:** visitors and page views (Web analytics), top pages, top referrers and countries.
- **Donations:** `donate_clicked` per week, broken down by `location`, to see which buttons work.
- **Applications and enquiries:** `volunteer_application_submitted` by `role`, `partner_enquiry_submitted` by `org_type`, `contact_message_sent`, each per week, plus the share with `verified = false`.
- **Newsletter funnel:** `newsletter_signup_started` → `newsletter_confirmed` (confirmation rate).
- **Content:** `blog_post_read` by `slug` against blog page views, and `programme_viewed` by `programme`.
- **Events and cohorts:** `reset_register_clicked` and `cohort_join_clicked` per week.

Funnels that follow one person across days only work for visitors who accepted cookies; counts and trends include everyone.
