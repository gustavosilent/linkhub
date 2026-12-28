import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { PlatformIcon } from "@/components/PlatformIcon";
import { PLATFORM_LABELS, type Platform } from "@/lib/discovery/types";
import { siteUrl } from "@/lib/env";
import type { PublicLink, PublicPage } from "@/lib/public-pages";
import { groupBySection } from "@/lib/sections";

const platformName = (p: string) => PLATFORM_LABELS[p as Platform] ?? "Link";

/** Deterministic bright gradient for pages without any image. */
function fallbackGradient(seed: string): string {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `linear-gradient(135deg, hsl(${h} 80% 72%), hsl(${(h + 50) % 360} 75% 55%))`;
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

const tile = "card transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-violet-600 dark:hover:border-violet-500";
const heading = "text-xs font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400";

function LinkAnchor({ l, children, className }: { l: PublicLink; children: React.ReactNode; className: string }) {
  // Plain anchor on purpose: /r/[id] is a click-logging redirect and must not be prefetched.
  return <a href={`/r/${l.id}`} rel="noopener noreferrer" className={className}>{children}</a>;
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
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function PublicPageView({ page }: { page: PublicPage }) {
  const featured = page.links.find((l) => l.featured) ?? null;
  const groups = groupBySection(page.links.filter((l) => l !== featured));
  const picture = page.profileUrl ?? page.artworkUrl;
  const empty = page.links.length === 0 && page.releases.length === 0 && page.photos.length === 0;
  const path = `/${page.rootSlug}${page.isRelease ? `/${page.slug}` : ""}`;

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-zinc-50 dark:bg-zinc-950">
      <StructuredData page={page} />
      <div className="relative h-44 overflow-hidden sm:h-60" aria-hidden="true"><Banner page={page} /></div>

      <main className="relative mx-auto -mt-16 flex w-full max-w-md flex-1 flex-col items-center gap-7 px-5 pb-12 text-center">
        {picture ? (
          // eslint-disable-next-line @next/next/no-img-element -- own storage or restricted cover art host, served as-is
          <img src={picture} alt={`${page.title} picture`} width={144} height={144} referrerPolicy="no-referrer"
            className="size-32 rounded-3xl object-cover shadow-lg ring-4 ring-white sm:size-36 dark:ring-zinc-950" />
        ) : (
          <span aria-hidden="true" className="flex size-32 items-center justify-center rounded-3xl bg-white text-5xl font-bold text-violet-600 shadow-lg ring-4 ring-white sm:size-36 dark:bg-zinc-900 dark:ring-zinc-950">
            {Array.from(page.title)[0]?.toUpperCase()}
          </span>
        )}
        <header className="-mt-2 flex flex-col gap-1">
          <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">{page.title}</h1>
          {page.isRelease && <Link href={`/${page.rootSlug}`} className="text-sm font-medium text-violet-600 hover:underline dark:text-violet-300">{page.rootTitle}</Link>}
          {page.bio && <p className="mx-auto mt-2 max-w-sm whitespace-pre-line text-zinc-600 dark:text-zinc-300">{page.bio}</p>}
        </header>

        {featured && (
          <LinkAnchor l={featured} className="group flex w-full items-center gap-4 rounded-2xl bg-violet-600 p-3 pr-5 text-left text-white shadow-lg shadow-violet-600/25 transition hover:-translate-y-0.5 hover:bg-violet-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600">
            <PlatformIcon platform={featured.platform} size={56} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[11px] font-bold uppercase tracking-widest text-violet-200">Featured</span>
              <span className="truncate text-lg font-bold">{featured.label}</span>
              <span className="text-xs text-violet-200">{platformName(featured.platform)}</span>
            </span>
            <Icon name="arrow" size={22} className="transition group-hover:translate-x-1" />
          </LinkAnchor>
        )}

        {groups.map((g) => (
          <section key={g.name ?? ""} className="flex w-full flex-col gap-3">
            {g.name && <h2 className={heading}>{g.name}</h2>}
            <ul className="flex flex-col gap-3">
              {g.items.map((l) => (
                <li key={l.id}>
                  <LinkAnchor l={l} className={`flex w-full items-center gap-3 p-2.5 pr-4 text-left font-semibold ${tile}`}>
                    <PlatformIcon platform={l.platform} size={42} />
                    <span className="min-w-0 flex-1 truncate">{l.label}</span>
                    <Icon name="arrow" className="text-zinc-400" />
                  </LinkAnchor>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {page.photos.length > 0 && (
          <section className="flex w-full flex-col gap-3">
            <h2 className={heading}>Photos</h2>
            <ul className="grid grid-cols-3 gap-2">
              {page.photos.map((f) => (
                <li key={f.id}>
                  <a href={f.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-violet-600">
                    {/* eslint-disable-next-line @next/next/no-img-element -- own storage URL, already resized on upload */}
                    <img src={f.url} alt={f.caption ?? `Photo on ${page.title}`} title={f.caption ?? undefined} loading="lazy"
                      className="aspect-square w-full object-cover transition hover:scale-105" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {page.releases.length > 0 && (
          <section className="flex w-full flex-col gap-3">
            <h2 className={heading}>More</h2>
            <ul className="flex flex-col gap-3">
              {page.releases.map((r) => (
                <li key={r.slug}>
                  <Link href={`/${page.slug}/${r.slug}`} className={`flex items-center gap-3 p-2.5 pr-4 text-left font-semibold ${tile}`}>
                    {r.artworkUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- restricted host, see above
                      <img src={r.artworkUrl} alt="" width={48} height={48} loading="lazy" referrerPolicy="no-referrer" className="size-12 rounded-xl object-cover" />
                    ) : <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-300"><Icon name="layers" /></span>}
                    <span className="min-w-0 flex-1 truncate">{r.title}</span>
                    <Icon name="arrow" className="text-zinc-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {empty && <p className="muted">Links coming soon.</p>}
      </main>
      <footer className="flex flex-col items-center gap-2 pb-8 text-xs text-zinc-500">
        <Logo />
        <p>
          {/* Visitors who are not the owner are asked to sign in, then get "not found". */}
          <Link href={`/dashboard/pages/${page.id}`} prefetch={false} className="hover:underline">Manage this page</Link>
          {" · "}<Link href="/privacy" className="hover:underline">Privacy</Link>
          {process.env.CONTACT_EMAIL && (
            <> · <a className="hover:underline" href={`mailto:${process.env.CONTACT_EMAIL}?subject=${encodeURIComponent(`Report: ${path}`)}`}>Report</a></>
          )}
        </p>
      </footer>
    </div>
  );
}
