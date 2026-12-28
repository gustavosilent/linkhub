import Image from "next/image";
import Link from "next/link";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { PlatformIcon } from "@/components/PlatformIcon";
import { PublicLinksBrowser } from "@/components/PublicLinksBrowser";
import { PLATFORM_LABELS, type Platform } from "@/lib/discovery/types";
import { siteUrl } from "@/lib/env";
import type { PublicLink, PublicPage } from "@/lib/public-pages";
import { groupBySection } from "@/lib/sections";

const platformName = (p: string) => PLATFORM_LABELS[p as Platform] ?? "Link";

const CURATED_GRADIENTS = [
  "linear-gradient(135deg, #2b1d17 0%, #9a3412 48%, #f59e0b 100%)",
  "linear-gradient(135deg, #132a27 0%, #0f766e 55%, #5eead4 100%)",
  "linear-gradient(135deg, #1f1b18 0%, #e04f2f 60%, #fbbf24 100%)",
  "linear-gradient(135deg, #1c1917 0%, #334155 55%, #e07a5f 100%)",
];

/** Deterministic curated warm editorial gradient for pages without a custom banner image. */
function fallbackGradient(seed: string): string {
  let sum = 0;
  for (const c of seed) sum = (sum * 31 + c.charCodeAt(0)) >>> 0;
  return CURATED_GRADIENTS[sum % CURATED_GRADIENTS.length];
}

function Banner({ page }: { page: PublicPage }) {
  if (page.backgroundUrl) {
    return <Image src={page.backgroundUrl} alt="" fill priority sizes="100vw" className="object-cover" />;
  }
  if (page.artworkUrl) {
    // Low-res cover art is enlarged and blurred so it reads as atmosphere instead of a pixelated photo.
    // eslint-disable-next-line @next/next/no-img-element -- host restricted to coverartarchive.org / archive.org by a DB check
    return <img src={page.artworkUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full scale-125 object-cover blur-2xl" />;
  }
  return <div className="h-full w-full" style={{ background: fallbackGradient(page.slug) }} />;
}

function LinkAnchor({ l, children, className }: { l: PublicLink; children: React.ReactNode; className: string }) {
  // Plain anchor on purpose: /r/[id] is a click-logging redirect and must not be prefetched.
  return (
    <a href={`/r/${l.id}`} rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

/** schema.org data so search engines and assistants can tell what this page collects. */
function StructuredData({ page }: { page: PublicPage }) {
  const urls = page.links.map((l) => l.url);
  const data = {
    "@context": "https://schema.org",
    "@type": page.isMusic ? (page.isRelease ? "MusicAlbum" : "MusicGroup") : "CollectionPage",
    name: page.title,
    url: `${siteUrl()}/${page.rootSlug}${page.isRelease ? `/${page.slug}` : ""}`,
    ...(page.bio ? { description: page.bio } : {}),
    ...(page.isMusic && page.isRelease ? { byArtist: { "@type": "MusicGroup", name: page.rootTitle } } : {}),
    ...(page.isMusic ? { sameAs: urls } : { significantLink: urls }),
  };
  // "<" is escaped so user text can never close the script element.
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export function PublicPageView({ page }: { page: PublicPage }) {
  const featured = page.links.find((l) => l.featured) ?? null;
  const groups = groupBySection(page.links.filter((l) => l !== featured));
  const picture = page.profileUrl ?? page.artworkUrl;
  const empty = page.links.length === 0 && page.releases.length === 0 && page.photos.length === 0;
  const path = `/${page.rootSlug}${page.isRelease ? `/${page.slug}` : ""}`;
  const fullUrl = `${siteUrl()}${path}`;

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[var(--bg)]">
      <StructuredData page={page} />

      <div className="relative h-48 overflow-hidden sm:h-60" aria-hidden="true">
        <Banner page={page} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-transparent" />
      </div>

      <main className="relative mx-auto -mt-16 flex w-full max-w-lg flex-1 flex-col items-center gap-7 px-5 pb-14 text-center">
        {picture ? (
          // eslint-disable-next-line @next/next/no-img-element -- own storage or restricted cover art host, served as-is
          <img
            src={picture}
            alt={`${page.title} picture`}
            width={136}
            height={136}
            referrerPolicy="no-referrer"
            className="size-32 rounded-3xl object-cover shadow-xl ring-4 ring-[var(--bg)] sm:size-34"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex size-32 items-center justify-center rounded-3xl bg-gradient-to-br from-[#e04f2f] to-[#f59e0b] font-display text-5xl font-extrabold text-white shadow-xl ring-4 ring-[var(--bg)] sm:size-34"
          >
            {Array.from(page.title)[0]?.toUpperCase()}
          </span>
        )}

        <header className="-mt-2 flex flex-col items-center gap-2">
          {page.isRelease && (
            <Link
              href={`/${page.rootSlug}`}
              className="chip bg-[var(--surface-muted)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              <Icon name="back" size={12} /> {page.rootTitle}
            </Link>
          )}
          <h1 className="heading text-balance text-3xl font-extrabold sm:text-4xl">{page.title}</h1>
          {page.bio && (
            <p className="mx-auto max-w-md whitespace-pre-line text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
              {page.bio}
            </p>
          )}
          <div className="mt-1 flex items-center gap-2">
            <span className="font-mono text-xs text-[var(--ink-muted)]">{path}</span>
            <CopyLinkButton value={fullUrl} label="Share" className="btn btn-secondary btn-sm py-1" />
          </div>
        </header>

        {featured && (
          <LinkAnchor
            l={featured}
            className="group flex w-full items-center gap-4 rounded-2xl bg-gradient-to-r from-[#171412] via-[#2c211b] to-[#a32f16] p-3.5 pr-5 text-left text-white shadow-xl shadow-black/15 ring-1 ring-white/10 transition duration-150 hover:-translate-y-0.5 hover:shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <PlatformIcon platform={featured.platform} size={56} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="inline-flex items-center gap-1 self-start rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-300">
                <Icon name="starFilled" size={10} /> Featured
              </span>
              <span className="truncate font-display text-lg font-bold leading-tight">{featured.label}</span>
              <span className="text-xs text-white/70">{platformName(featured.platform)}</span>
            </span>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/12 text-white transition group-hover:bg-white/22">
              <Icon name="arrowUpRight" size={18} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </LinkAnchor>
        )}

        {groups.length > 0 && <PublicLinksBrowser groups={groups} />}

        {page.photos.length > 0 && (
          <section className="flex w-full flex-col gap-3">
            <div className="flex items-center justify-center">
              <span className="chip bg-teal-500/12 px-3 py-1 text-teal-700 dark:text-teal-300">
                <Icon name="photo" size={12} />
                <span className="uppercase tracking-widest">Photos</span>
              </span>
            </div>
            <ul className="grid grid-cols-3 gap-2.5">
              {page.photos.map((f) => (
                <li key={f.id}>
                  <a
                    href={f.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative block overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- own storage URL, already resized on upload */}
                    <img
                      src={f.url}
                      alt={f.caption ?? `Photo on ${page.title}`}
                      title={f.caption ?? undefined}
                      loading="lazy"
                      className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    {f.caption && (
                      <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/75 to-transparent px-2 pt-5 pb-1.5 text-[11px] font-medium text-white opacity-0 transition group-hover:opacity-100">
                        {f.caption}
                      </span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {page.releases.length > 0 && (
          <section className="flex w-full flex-col gap-3">
            <div className="flex items-center justify-center">
              <span className="chip bg-[var(--surface-muted)] px-3 py-1 text-[var(--ink-muted)]">
                <Icon name="layers" size={12} />
                <span className="uppercase tracking-widest">More pages</span>
              </span>
            </div>
            <ul className="flex flex-col gap-2.5">
              {page.releases.map((r) => (
                <li key={r.slug}>
                  <Link
                    href={`/${page.slug}/${r.slug}`}
                    className="group card flex items-center gap-3.5 p-2.5 pr-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--accent)]/45 hover:shadow-md"
                  >
                    {r.artworkUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- restricted host, see above
                      <img
                        src={r.artworkUrl}
                        alt=""
                        width={48}
                        height={48}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="size-12 rounded-xl object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      >
                        <Icon name="layers" size={20} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1 truncate font-semibold">{r.title}</span>
                    <Icon name="arrow" size={16} className="text-[var(--ink-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--accent)]" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {empty && (
          <div className="card-muted w-full p-8 text-center">
            <p className="muted">Links coming soon.</p>
          </div>
        )}
      </main>

      <footer className="flex flex-col items-center gap-2.5 border-t border-[var(--border)]/60 py-8 text-xs text-[var(--ink-muted)]">
        <Logo />
        <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          {/* Visitors who are not the owner are asked to sign in, then get "not found". */}
          <Link href={`/dashboard/pages/${page.id}`} prefetch={false} className="hover:text-[var(--ink)] hover:underline">
            Manage this hub
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/privacy" className="hover:text-[var(--ink)] hover:underline">
            Privacy
          </Link>
          {process.env.CONTACT_EMAIL && (
            <>
              <span aria-hidden="true">·</span>
              <a
                className="hover:text-[var(--ink)] hover:underline"
                href={`mailto:${process.env.CONTACT_EMAIL}?subject=${encodeURIComponent(`Report: ${path}`)}`}
              >
                Report
              </a>
            </>
          )}
        </p>
      </footer>
    </div>
  );
}
