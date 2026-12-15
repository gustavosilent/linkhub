import Link from "next/link";
import { PLATFORM_LABELS, type Platform } from "@/lib/discovery/types";
import type { PublicPage } from "@/lib/public-pages";

export function PublicPageView({ page }: { page: PublicPage }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6 px-5 py-12 text-center">
      {page.artworkUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- host is restricted to coverartarchive.org / archive.org by a DB check
        <img src={page.artworkUrl} alt={`${page.title} cover art`} width={240} height={240} referrerPolicy="no-referrer"
          className="size-60 rounded-xl object-cover shadow-lg" />
      )}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{page.title}</h1>
        {page.isRelease && (
          <Link href={`/${page.rootSlug}`} className="text-sm text-zinc-500 hover:underline">{page.rootTitle}</Link>
        )}
        {page.bio && <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{page.bio}</p>}
      </div>

      <ul className="flex w-full flex-col gap-3">
        {page.links.map((l) => (
          <li key={l.id}>
            {/* Plain anchor on purpose: /r/[id] is a click-logging redirect and must not be prefetched. */}
            <a href={`/r/${l.id}`} rel="noopener noreferrer"
              className="block w-full rounded-xl border border-zinc-300 px-4 py-3 font-medium transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900">
              {l.label}
              {l.label !== PLATFORM_LABELS[l.platform as Platform] && PLATFORM_LABELS[l.platform as Platform] && (
                <span className="ml-2 text-xs font-normal text-zinc-500">{PLATFORM_LABELS[l.platform as Platform]}</span>
              )}
            </a>
          </li>
        ))}
      </ul>

      {page.releases.length > 0 && (
        <section className="flex w-full flex-col gap-3 text-left">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Releases</h2>
          <ul className="flex flex-col gap-2">
            {page.releases.map((r) => (
              <li key={r.slug}>
                <Link href={`/${page.slug}/${r.slug}`} className="flex items-center gap-3 rounded-xl border border-zinc-200 p-2 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-900">
                  {r.artworkUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- restricted host, see above
                    <img src={r.artworkUrl} alt="" width={48} height={48} loading="lazy" referrerPolicy="no-referrer" className="size-12 rounded object-cover" />
                  )}
                  <span className="font-medium">{r.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
