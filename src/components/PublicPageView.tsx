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

function Banner({ page }: { page: PublicPage }) {
  if (page.backgroundUrl) {
    return (
      <div className="relative h-52 overflow-hidden border-b border-[var(--line)] sm:h-64" aria-hidden="true">
        <Image src={page.backgroundUrl} alt="" fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/40 to-transparent" />
      </div>
    );
  }
  if (page.artworkUrl) {
    return (
      <div className="relative h-52 overflow-hidden border-b border-[var(--line)] sm:h-64" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- host restricted to coverartarchive.org / archive.org by a DB check */}
        <img src={page.artworkUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full scale-125 object-cover blur-2xl opacity-65" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/45 to-transparent" />
      </div>
    );
  }
  return null;
}

function LinkAnchor({ l, children, className }: { l: PublicLink; children: React.ReactNode; className: string }) {
  return (
    <a href={`/r/${l.id}`} rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

/** schema.org data so search engines and assistants understand what this hub collects. */
function StructuredData({ page }: { page: PublicPage }) {
  const urls = page.links.map((l) => l.url);
  const url = `${siteUrl()}/${page.rootSlug}${page.isRelease ? `/${page.slug}` : ""}`;
  const image = page.backgroundUrl || page.profileUrl || page.artworkUrl || undefined;
  const data = page.isMusic
    ? {
        "@context": "https://schema.org",
        "@type": page.isRelease ? "MusicAlbum" : "MusicGroup",
        name: page.title,
        url,
        ...(page.bio ? { description: page.bio } : {}),
        ...(image ? { image } : {}),
        ...(page.isRelease ? { byArtist: { "@type": "MusicGroup", name: page.rootTitle } } : {}),
        sameAs: urls,
      }
    : {
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        name: page.title,
        url,
        ...(page.bio ? { description: page.bio } : {}),
        ...(image ? { image } : {}),
        mainEntity: {
          "@type": "Thing",
          name: page.title,
          url,
          ...(page.bio ? { description: page.bio } : {}),
          sameAs: urls,
        },
        significantLink: urls,
      };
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
  const hasBanner = Boolean(page.backgroundUrl || page.artworkUrl);
  const empty = page.links.length === 0 && page.releases.length === 0 && page.photos.length === 0;
  const path = `/${page.rootSlug}${page.isRelease ? `/${page.slug}` : ""}`;
  const fullUrl = `${siteUrl()}${path}`;

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#080808] text-[#F4F2EE]">
      <StructuredData page={page} />

      <header className="flex h-12 w-full items-center justify-between border-b border-[var(--line)] px-5 sm:px-8">
        <Logo context={page.slug.toUpperCase()} />
        <CopyLinkButton value={fullUrl} label="SHARE" className="btn btn-ghost btn-sm" />
      </header>

      <Banner page={page} />

      <main className={`mx-auto flex w-full max-w-2xl flex-1 flex-col gap-10 px-5 pb-16 sm:px-8 ${hasBanner ? "-mt-14 relative" : "pt-12"}`}>
        {/* Profile Header */}
        <header className="flex flex-col items-start gap-4">
          {picture && (
            // eslint-disable-next-line @next/next/no-img-element -- own storage or restricted cover art host
            <img
              src={picture}
              alt={`${page.title} picture`}
              width={96}
              height={96}
              referrerPolicy="no-referrer"
              className="size-24 border border-[var(--line-strong)] bg-[#080808] object-cover"
            />
          )}
          {page.isRelease && (
            <Link href={`/${page.rootSlug}`} className="kicker hover:text-[#F4F2EE]">
              ← {page.rootTitle}
            </Link>
          )}
          <h1 className="poster w-full break-words text-[clamp(2.5rem,8vw,5rem)] leading-[0.88]">{page.title}</h1>
          {page.bio && (
            <p className="max-w-lg whitespace-pre-line font-mono text-xs leading-relaxed text-[var(--ink-muted)] sm:text-sm">
              {page.bio}
            </p>
          )}
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-dim)]">
            {path} · {page.links.length} {page.links.length === 1 ? "LINK" : "LINKS"}
          </p>
        </header>

        {/* Featured Link — inverted stark white block, red on hover */}
        {featured && (
          <LinkAnchor
            l={featured}
            className="group flex w-full items-center gap-4 bg-[#F4F2EE] p-4 text-left text-[#080808] transition duration-150 hover:bg-[#FF2A1F] hover:text-[#F4F2EE] focus-visible:outline-1 focus-visible:outline-[#FF2A1F]"
          >
            <PlatformIcon platform={featured.platform} size={46} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em]">
                <span className="inline-block size-1.5 rounded-full bg-[#FF2A1F] group-hover:bg-[#F4F2EE]" aria-hidden="true" />
                FEATURED · {platformName(featured.platform)}
              </span>
              <span className="truncate font-display text-xl font-black uppercase tracking-[-0.02em]">
                {featured.label}
              </span>
            </span>
            <Icon name="arrowUpRight" size={20} className="shrink-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </LinkAnchor>
        )}

        {groups.length > 0 && <PublicLinksBrowser groups={groups} />}

        {/* Contact Sheet Photos */}
        {page.photos.length > 0 && (
          <section className="flex w-full flex-col gap-3">
            <h2 className="kicker">
              <span className="text-[#FF2A1F]">★</span> / CONTACT SHEET [{page.photos.length}]
            </h2>
            <ul className="grid grid-cols-3 gap-2">
              {page.photos.map((f, idx) => (
                <li key={f.id}>
                  <a
                    href={f.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative block overflow-hidden border border-[var(--line)] bg-[var(--surface)]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- own storage URL */}
                    <img
                      src={f.url}
                      alt={f.caption ?? `Frame ${idx + 1} on ${page.title}`}
                      title={f.caption ?? undefined}
                      loading="lazy"
                      className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-[#080808]/85 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-[#F4F2EE] opacity-0 transition group-hover:opacity-100">
                      <span>[{String(idx + 1).padStart(2, "0")}]</span>
                      {f.caption && <span className="truncate pl-2">{f.caption}</span>}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Sub-pages */}
        {page.releases.length > 0 && (
          <section className="flex w-full flex-col">
            <h2 className="mb-2.5 kicker">
              <span className="text-[#FF2A1F]">+</span> / MORE PAGES [{page.releases.length}]
            </h2>
            <ul className="border-t border-[var(--line)]">
              {page.releases.map((r) => (
                <li key={r.slug} className="border-b border-[var(--line)]">
                  <Link
                    href={`/${page.slug}/${r.slug}`}
                    className="group flex items-center justify-between gap-4 py-3.5 transition hover:bg-[var(--surface-2)] sm:px-2"
                  >
                    <span className="truncate font-display text-lg font-extrabold uppercase">{r.title}</span>
                    <span className="font-mono text-xs text-[var(--ink-muted)] transition group-hover:text-[#FF2A1F]">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {empty && (
          <div className="border border-dashed border-[var(--line)] p-10 text-center font-mono text-xs uppercase tracking-[0.12em] text-[var(--ink-dim)]">
            LINKS COMING SOON.
          </div>
        )}
      </main>

      <footer className="mt-auto border-t border-[var(--line)]">
        <div className="flex h-12 w-full items-center justify-between gap-4 px-5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)] sm:px-8">
          <Logo />
          <p className="flex items-center gap-4">
            <Link href={`/dashboard/pages/${page.id}`} prefetch={false} className="hover:text-[#F4F2EE]">
              MANAGE
            </Link>
            <Link href="/privacy" className="hover:text-[#F4F2EE]">
              PRIVACY
            </Link>
            {process.env.CONTACT_EMAIL && (
              <a
                className="hover:text-[#FF2A1F]"
                href={`mailto:${process.env.CONTACT_EMAIL}?subject=${encodeURIComponent(`Report: ${path}`)}`}
              >
                REPORT
              </a>
            )}
          </p>
        </div>
      </footer>
    </div>
  );
}
