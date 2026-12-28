import Image from "next/image";
import Link from "next/link";
import { PlatformIcon, isSocial } from "@/components/PlatformIcon";
import { PLATFORM_LABELS, type Platform } from "@/lib/discovery/types";
import { siteUrl } from "@/lib/env";
import type { PublicLink, PublicPage } from "@/lib/public-pages";

const platformName = (p: string) => PLATFORM_LABELS[p as Platform] ?? "Link";

/** Deterministic dark gradient for pages without any image. */
function fallbackGradient(seed: string): string {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `linear-gradient(135deg, hsl(${h} 55% 22%), hsl(${(h + 60) % 360} 60% 10%))`;
}

function Background({ page }: { page: PublicPage }) {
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

const glass = "border border-white/20 bg-white/10 backdrop-blur-md transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white";

function LinkAnchor({ l, children, className }: { l: PublicLink; children: React.ReactNode; className: string }) {
  // Plain anchor on purpose: /r/[id] is a click-logging redirect and must not be prefetched.
  return <a href={`/r/${l.id}`} rel="noopener noreferrer" className={className}>{children}</a>;
}

/** schema.org data so search engines and assistants can tell which profiles belong to this artist or release. */
function StructuredData({ page }: { page: PublicPage }) {
  const data = {
    "@context": "https://schema.org",
    "@type": page.isRelease ? "MusicAlbum" : "MusicGroup",
    name: page.title,
    url: `${siteUrl()}/${page.rootSlug}${page.isRelease ? `/${page.slug}` : ""}`,
    ...(page.bio ? { description: page.bio } : {}),
    ...(page.isRelease ? { byArtist: { "@type": "MusicGroup", name: page.rootTitle } } : {}),
    sameAs: page.links.map((l) => l.url),
  };
  // "<" is escaped so user text can never close the script element.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function PublicPageView({ page }: { page: PublicPage }) {
  const featured = page.links.find((l) => l.featured) ?? null;
  const rest = page.links.filter((l) => l !== featured);
  const music = rest.filter((l) => !isSocial(l.platform));
  const social = rest.filter((l) => isSocial(l.platform));

  return (
    <div className="relative isolate flex min-h-dvh flex-1 flex-col text-white">
      <StructuredData page={page} />
      <div className="fixed inset-0 -z-20 overflow-hidden bg-zinc-950" aria-hidden="true"><Background page={page} /></div>
      <div className="fixed inset-0 -z-10 bg-gradient-to-b from-black/15 via-black/45 to-black/85" aria-hidden="true" />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6 px-5 pb-10 pt-16 text-center sm:pt-24">
        {page.artworkUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- restricted host, see above
          <img src={page.artworkUrl} alt={`${page.title} cover art`} width={200} height={200} referrerPolicy="no-referrer"
            className="size-44 rounded-2xl object-cover shadow-2xl ring-1 ring-white/30 sm:size-52" />
        )}
        <header className="flex flex-col gap-1">
          <h1 className="text-balance text-3xl font-bold tracking-tight drop-shadow sm:text-4xl">{page.title}</h1>
          {page.isRelease && <Link href={`/${page.rootSlug}`} className="text-sm text-white/80 hover:underline">{page.rootTitle}</Link>}
          {page.bio && <p className="mx-auto mt-2 max-w-sm text-sm text-white/85">{page.bio}</p>}
        </header>

        {featured && (
          <LinkAnchor l={featured} className="group flex w-full items-center gap-4 rounded-2xl bg-white p-3 pr-5 text-left text-black shadow-2xl transition hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            <PlatformIcon platform={featured.platform} size={56} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">Featured</span>
              <span className="truncate text-lg font-bold">{featured.label}</span>
              <span className="text-xs text-zinc-500">{platformName(featured.platform)}</span>
            </span>
            <span aria-hidden="true" className="text-2xl transition group-hover:translate-x-1">›</span>
          </LinkAnchor>
        )}

        {music.length > 0 && (
          <ul className="flex w-full flex-col gap-3">
            {music.map((l) => (
              <li key={l.id}>
                <LinkAnchor l={l} className={`flex w-full items-center gap-3 rounded-2xl p-2 pr-4 text-left font-medium ${glass}`}>
                  <PlatformIcon platform={l.platform} size={40} />
                  <span className="min-w-0 flex-1 truncate">{l.label}</span>
                  <span aria-hidden="true" className="text-white/60">›</span>
                </LinkAnchor>
              </li>
            ))}
          </ul>
        )}

        {social.length > 0 && (
          <ul className="flex flex-wrap items-center justify-center gap-3" aria-label="Social links">
            {social.map((l) => (
              <li key={l.id}>
                <LinkAnchor l={l} className={`flex size-12 items-center justify-center rounded-full ${glass}`}>
                  <span className="sr-only">{l.label}</span>
                  <PlatformIcon platform={l.platform} size={48} chip={false} />
                </LinkAnchor>
              </li>
            ))}
          </ul>
        )}

        {page.releases.length > 0 && (
          <section className="flex w-full flex-col gap-3 text-left">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-white/70">Releases</h2>
            <ul className="flex flex-col gap-2">
              {page.releases.map((r) => (
                <li key={r.slug}>
                  <Link href={`/${page.slug}/${r.slug}`} className={`flex items-center gap-3 rounded-2xl p-2 ${glass}`}>
                    {r.artworkUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- restricted host, see above
                      <img src={r.artworkUrl} alt="" width={56} height={56} loading="lazy" referrerPolicy="no-referrer" className="size-14 rounded-lg object-cover" />
                    ) : <span aria-hidden="true" className="size-14 rounded-lg bg-white/10" />}
                    <span className="font-medium">{r.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {page.links.length === 0 && page.releases.length === 0 && <p className="text-sm text-white/70">Links coming soon.</p>}
      </main>
      <footer className="pb-6 text-center text-xs text-white/50">
        Made with LinkHub · <Link href="/privacy" className="hover:underline">Privacy</Link>
        {process.env.CONTACT_EMAIL && (
          <> · <a className="hover:underline" href={`mailto:${process.env.CONTACT_EMAIL}?subject=${encodeURIComponent(`Report: /${page.rootSlug}${page.isRelease ? `/${page.slug}` : ""}`)}`}>Report</a></>
        )}
      </footer>
    </div>
  );
}
