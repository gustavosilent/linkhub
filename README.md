# LinkHub

Link-in-bio pages and smart links for musicians, with **automatic discovery** of public links.
Search an artist or release → LinkHub looks up public links → you review, reorder and publish → clicks are counted
(no cookies, no IP addresses stored).

Next.js 16 (App Router, Cache Components) · Supabase (Postgres, Auth, RLS) · Vercel · GitHub Actions.

## How discovery works

| Step | Source | Notes |
| --- | --- | --- |
| Find the artist/release | [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API) search | Community-edited; always shown to a human to confirm |
| Artist links | MusicBrainz URL relationships | Streaming, Bandcamp, socials, official site |
| Release links | MusicBrainz release URL relationships + iTunes Search + Deezer Search | iTunes/Deezer are keyless and accepted **only on an exact artist + title match** |
| Cross-platform expansion | [Odesli](https://odesli.co) | **Optional.** Its keyless API was shut down (401 `PUBLIC_API_ACCESS_DEPRECATED`); runs only if `ODESLI_API_KEY` is set. Unverified against a live key. |
| Link health | Server-side HEAD/GET | SSRF-guarded. Only 404/410 = "broken"; bot-blocked sites show "could not verify" |

Discovered links are **suggestions**: nothing is published until the owner reviews them.

## Environment variables

Set in `.env.local` for development and in Vercel → Settings → Environment Variables for deployments. Never commit them.

| Name | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | Supabase anon/publishable key (RLS protects data) |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | Bypasses RLS; used only to record clicks and resolve `/r/[id]` |
| `NEXT_PUBLIC_SITE_URL` | public | Deployed base URL (auth redirects, OG tags) |
| `MUSICBRAINZ_USER_AGENT` | server | Required by MusicBrainz policy, e.g. `LinkHub/0.1 (https://github.com/OWNER/REPO)` |
| `ODESLI_API_KEY` | server, optional | Enables Odesli expansion |

## Setup

1. Create a Supabase project. In **SQL editor** run `supabase/migrations/0001_init.sql` (or `supabase db push`).
2. Supabase → Authentication → URL Configuration: set Site URL to `NEXT_PUBLIC_SITE_URL` and add `<SITE_URL>/auth/complete` to Redirect URLs (also your Vercel preview domain if you want sign-in on previews). Migrations `0002`/`0003` add page backgrounds (Storage bucket `page-images`) and featured links.
3. `npm ci && npm run dev`.

Scripts: `npm run lint | typecheck | test | build`.

DB tests (needs Docker): see `supabase/tests/`. CI runs them against Postgres 16 with a small shim of Supabase's `auth` schema.

## Deploy (Vercel + GitHub)

Push to GitHub, import the repo in Vercel, add the environment variables above, deploy. Every PR gets a preview deployment; `main` deploys to production.

## Security and privacy notes

- All tables use RLS; anonymous users can read only published pages and visible links, and can write nothing.
- `/r/[id]` redirects only to stored, re-validated `https` URLs of published pages.
- Link checking uses an SSRF guard: public `https` only, every redirect hop re-validated, and the resolved IP is checked at connect time.
- Clicks store: timestamp, country (from the Vercel header), referrer *host*, coarse device class. Bots and prefetches are skipped.
- Rate limiting is in-memory per serverless instance (best effort). Replace with a shared store if abuse appears.
- CSP currently sets only the nonce-free directives (`frame-ancestors`, `base-uri`, `form-action`, `object-src`); a script-src policy needs per-request nonces.
- Sign-in is by emailed magic link. It uses Supabase's implicit flow on purpose, so the link works on any device or browser (e.g. a phone's mail app). The session travels in the URL fragment to `/auth/complete`, which stores it in cookies. One-time, expires quickly.
- Typing a code instead of clicking needs a custom email template (`supabase/templates/`), which Supabase only allows on a paid plan or with custom SMTP. Once available: push the templates, set `NEXT_PUBLIC_EMAIL_CODE_LOGIN=1`.

## Known limits (v1)

Unknown/unpublished page URLs show a not-found page with `noindex` but an HTTP 200 status (Next.js Cache Components streams a 200 shell first); some crawlers may label them "soft 404". MusicBrainz coverage is thin for small artists; no pre-save campaigns, email capture or pixels; no custom domains; slugs cannot be renamed.
