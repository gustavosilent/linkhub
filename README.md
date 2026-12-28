# LinkHub

**Everything you do, one link.** Public link hubs for projects, websites, music, social profiles, communities, shops, videos, and photo galleries — with optional automatic discovery of music streaming links.
Create your hub → add links by category → share one clean URL → track privacy-first clicks (no cookies, no IP addresses stored).

Next.js 16 (App Router, Cache Components) · Neon Postgres (RLS) · Better Auth · Vercel Blob · Resend · Vercel · GitHub Actions.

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

Set in Vercel → Settings → Environment Variables (and `.env.local` for development). Never commit them.

| Name | Source | Purpose |
| --- | --- | --- |
| `PGHOST`, `PGDATABASE` | Neon integration | Database the app connects to (per preview branch) |
| `DATABASE_URL_UNPOOLED` | Neon integration | **Owner** connection, for migrations only. The app never reads it |
| `APP_DB_PASSWORD` | generated | Password of the restricted `linkhub_app` role |
| `BETTER_AUTH_SECRET` | generated (`openssl rand -base64 32`) | Signs session cookies |
| `RESEND_API_KEY`, `EMAIL_FROM` | Resend | Sign-in emails; the sender domain must be verified in Resend |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob store | Background image uploads |
| `BLOB_PUBLIC_HOST` | Vercel Blob store | `<store>.public.blob.vercel-storage.com`, used by Next/Image (build time) |
| `NEXT_PUBLIC_SITE_URL` | you | Deployed base URL (sign-in links, OG tags) |
| `ADMIN_PASSWORD` | you (16+ characters, from a password manager) | Unlocks `/admin`. Admin is off without it |
| `CONTACT_EMAIL` | you | Shown on `/privacy` and used by the "Report" link (read at build time) |
| `NEXT_PUBLIC_EMAIL_CODE_LOGIN` | optional | `1` adds a typed code to the sign-in email |
| `MUSICBRAINZ_USER_AGENT` | you | Required by MusicBrainz policy, e.g. `LinkHub/0.1 (https://github.com/OWNER/REPO)` |
| `ODESLI_API_KEY` | optional | Enables Odesli expansion |

## Setup

Local development needs a Postgres 17+ (Docker is enough):

```bash
docker run -d --name linkhub-pg -e POSTGRES_PASSWORD=dev -p 127.0.0.1:5432:5432 postgres:17-alpine
MIGRATION_DATABASE_URL=postgres://postgres:dev@127.0.0.1:5432/postgres APP_DB_PASSWORD=dev npm run db:migrate
```

`.env.local`: `DATABASE_APP_URL=postgres://linkhub_app:dev@127.0.0.1:5432/postgres` and a random `BETTER_AUTH_SECRET`. Then `npm ci && npm run dev`. Without `RESEND_API_KEY`, development prints the sign-in link in the terminal.

Schema changes: add a new file in `db/migrations/`, then run `npm run db:migrate` with the owner connection **before** deploying code that needs it.

Scripts: `npm run lint | typecheck | test | build | db:migrate`. RLS tests: run `db/tests/rls.sql` with `psql` as superuser on a freshly migrated, throwaway database (CI does this).

## Deploy (Vercel + GitHub)

Import the repo in Vercel, connect Neon and a public Blob store, add the environment variables above, run the migrations, deploy. Every PR gets a preview deployment; `main` deploys to production.

Moving an existing Supabase installation: see `scripts/migration/README.md`.

## Moderation and limits

- `/admin`: users, pages, links, click counts and today's email use. It can remove or restore a page or link and suspend a user. It cannot edit content or sign in as anyone.
- Sign-in emails are capped at 90% of Resend's free plan: 90 a day and 2,700 a month (`src/lib/mail-quota.ts`). The sign-in page then shows a countdown to the reset.
- `/privacy` describes what is stored. Update it whenever that changes, and have it reviewed before opening to the public.

## Pending before public launch

- [ ] **Public domain** (not chosen yet). Then: add it in Vercel, set `NEXT_PUBLIC_SITE_URL`, verify it in Resend and set `EMAIL_FROM` to an address on it. Without a verified sending domain, Resend delivers only to the Resend account's own address, so **nobody else can sign up**.
- [ ] `ADMIN_PASSWORD` and `CONTACT_EMAIL` set for Production and Preview.
- [ ] Privacy and rules page reviewed for LGPD and GDPR.
- [ ] Neon preview branching enabled, so previews stop using the production database.
- [ ] Cutover from Supabase (`scripts/migration/README.md`).

## Search and AI discovery

`/robots.txt`, `/sitemap.xml` and `/llms.txt` list the published pages (previews are blocked from indexing), and each page carries schema.org data with its profile links. `llms.txt` is a proposed convention: it does not guarantee that any assistant will use it.

## Security and privacy notes

- App tables use RLS. The app logs in as `linkhub_app`, which can read no app data until a transaction switches to a narrower role (anonymous, signed-in owner, or click writer). Anonymous visitors read only published pages and visible links.
- Better Auth's tables are readable by the app login role only, never by the per-request roles.
- The only auth endpoint exposed over HTTP is magic-link verification. Sending links and checking codes go through server actions with database-backed limits.
- `/r/[id]` redirects only to stored, re-validated `https` URLs of published pages.
- Link checking uses an SSRF guard: public `https` only, every redirect hop re-validated, and the resolved IP is checked at connect time.
- Clicks store: timestamp, country (from the Vercel header), referrer *host*, coarse device class. Bots and prefetches are skipped.
- Rate limiting is in-memory per serverless instance (best effort). Replace with a shared store if abuse appears.
- CSP currently sets only the nonce-free directives (`frame-ancestors`, `base-uri`, `form-action`, `object-src`); a script-src policy needs per-request nonces.
- Sign-in is by emailed magic link (Better Auth): one-time, valid 10 minutes, stored hashed, and it works on any device or browser.

## Known limits (v1)

Unknown/unpublished page URLs show a not-found page with `noindex` but an HTTP 200 status (Next.js Cache Components streams a 200 shell first); some crawlers may label them "soft 404". MusicBrainz coverage is thin for small artists; no pre-save campaigns, email capture or pixels; no custom domains; slugs cannot be renamed.
