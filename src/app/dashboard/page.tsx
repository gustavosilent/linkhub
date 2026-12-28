import Link from "next/link";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { Icon } from "@/components/Icon";
import { NewPageForm } from "@/components/NewPageForm";
import { requireUser } from "@/lib/auth";
import { matchCategoryByName } from "@/lib/categories";
import { asUser } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { togglePublished } from "./actions";

export const metadata = { title: "Hubs" };

interface PageRow {
  id: string;
  slug: string;
  title: string;
  bio: string | null;
  published: boolean;
  parent_id: string | null;
  profile_url: string | null;
  links: number;
  photos: number;
  sections: string[];
}

export default async function Dashboard() {
  const { user } = await requireUser();
  const base = siteUrl();
  const prefix = `${base.replace(/^https?:\/\//, "")}/`;

  const { pages, clicksByPage } = await asUser(user.id, async (db) => {
    const { rows: pages } = await db.query<PageRow>(
      `select p.id, p.slug, p.title, p.bio, p.published, p.parent_id, p.profile_url,
              (select count(*)::int from links l where l.page_id = p.id) as links,
              (select count(*)::int from photos f where f.page_id = p.id) as photos,
              coalesce((select array_agg(distinct l.section) from links l where l.page_id = p.id and l.section is not null), '{}') as sections
         from pages p where p.owner_id = $1 order by p.created_at desc`,
      [user.id],
    );
    const { rows: stats } = await db.query<{ page_id: string; clicks: number }>(
      "select page_id, sum(clicks)::int as clicks from click_stats(30) group by page_id",
    );
    return {
      pages,
      clicksByPage: new Map(stats.map((s) => [s.page_id, Number(s.clicks)])),
    };
  });

  const roots = pages.filter((p) => !p.parent_id);

  // State A: First-time user — direct 2-column claim screen, zero fluff.
  if (roots.length === 0) {
    return (
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.1fr]">
        <div className="flex flex-col gap-5">
          <p className="kicker break-all">
            <span className="text-[#FF2A1F]">01</span> / SETUP · {user.email}
          </p>
          <h1 className="poster text-5xl sm:text-6xl">
            CLAIM YOUR URL<span className="text-[#FF2A1F]">.</span>
          </h1>
          <p className="max-w-md font-mono text-xs leading-relaxed text-[var(--ink-muted)]">
            Set your main LinkHub address, then add links inside by category.
          </p>
          <div className="border-t border-[var(--line)] pt-5">
            <Link
              href="/dashboard/new?import=music"
              className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] transition hover:text-[#F4F2EE]"
            >
              <Icon name="music" size={14} />
              <span>AUTO-IMPORT MUSIC LINKS ↗</span>
            </Link>
          </div>
        </div>

        <NewPageForm welcomeMode parentId={null} prefix={prefix} />
      </div>
    );
  }

  // State B: Returning user — generic profile overview with all hubs listed uniformly below.
  const subPagesOf = (id: string) => pages.filter((p) => p.parent_id === id);
  const liveCount = roots.filter((p) => p.published).length;
  const totalLinks = pages.reduce((n, p) => n + p.links, 0);
  const totalPhotos = pages.reduce((n, p) => n + p.photos, 0);
  const totalClicks = [...clicksByPage.values()].reduce((n, c) => n + c, 0);

  return (
    <div className="flex flex-col gap-10">
      {/* Top Generic Profile Header */}
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-8">
        <div className="flex min-w-0 flex-col gap-2">
          <p className="kicker">
            <span className="text-[#FF2A1F]">01</span> / PROFILE · {liveCount} LIVE OF {roots.length}
          </p>
          <h1 className="poster text-5xl sm:text-6xl">
            YOUR HUBS<span className="text-[#FF2A1F]">.</span>
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-[var(--ink-muted)]">
            <span className="break-all text-[#F4F2EE]">{user.email}</span>
            <Link href="/dashboard/analytics" className="uppercase tracking-[0.12em] transition hover:text-[#F4F2EE]">
              ANALYTICS ↗
            </Link>
            <Link href="/dashboard/account" className="uppercase tracking-[0.12em] transition hover:text-[#F4F2EE]">
              ACCOUNT ↗
            </Link>
          </div>
        </div>

        <Link href="/dashboard/new" className="btn btn-primary">
          <span className="dot-red" aria-hidden="true" />
          + NEW HUB
        </Link>
      </section>

      {/* Exposed 4-cell Account-Wide KPI Grid */}
      <dl className="grid grid-cols-2 border border-[var(--line)] sm:grid-cols-4">
        {[
          ["01", "HUBS", roots.length],
          ["02", "LINKS", totalLinks],
          ["03", "PHOTOS", totalPhotos],
          ["04", "CLICKS 30D", totalClicks],
        ].map(([num, label, value], i) => (
          <div
            key={label}
            className={`${i < 2 ? "border-b sm:border-b-0" : ""} ${i % 2 === 0 ? "border-r" : ""} ${
              i < 3 ? "sm:border-r" : ""
            } border-[var(--line)] bg-[var(--surface)] p-5`}
          >
            <dt className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              <span className="text-[#FF2A1F]">{num}</span> / {label}
            </dt>
            <dd className="mt-2 font-display text-4xl font-black tabular-nums text-[#F4F2EE]">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {/* All Hubs List */}
      <section className="flex flex-col">
        <div className="flex items-center justify-between border-b border-[var(--line)] pb-2.5">
          <h2 className="kicker">
            <span className="text-[#FF2A1F]">02</span> / ALL HUBS ({roots.length})
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-dim)]">
            NEWEST FIRST
          </span>
        </div>

        <ul className="divide-y divide-[var(--line)] border-b border-[var(--line)]">
          {roots.map((p) => {
            const hubUrl = `${base}/${p.slug}`;
            const hubClicks = clicksByPage.get(p.id) ?? 0;
            const subs = subPagesOf(p.id);

            return (
              <li key={p.id} className="flex flex-col">
                <div className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-4">
                    {p.profile_url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- own storage URL
                      <img
                        src={p.profile_url}
                        alt={p.title}
                        className="size-12 shrink-0 border border-[var(--line-strong)] object-cover sm:size-14"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex size-12 shrink-0 items-center justify-center border border-[var(--line-strong)] bg-[var(--surface-2)] font-display text-2xl font-black uppercase text-[#F4F2EE] sm:size-14"
                      >
                        {Array.from(p.title)[0]?.toUpperCase()}
                      </span>
                    )}

                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-3">
                        <Link
                          href={`/dashboard/pages/${p.id}`}
                          className="font-display text-xl font-black uppercase tracking-[-0.02em] text-[#F4F2EE] transition hover:text-[#FF2A1F] sm:text-2xl"
                        >
                          {p.title}
                        </Link>
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                          <span className={p.published ? "text-[#22C55E]" : "text-[var(--ink-dim)]"}>●</span>{" "}
                          {p.published ? "LIVE" : "DRAFT"}
                        </span>
                      </div>

                      <p className="font-mono text-xs text-[var(--ink-muted)]">
                        /{p.slug} · {p.links} LINKS · {p.photos} PHOTOS · {hubClicks} CLICKS
                      </p>

                      {p.bio && (
                        <p className="line-clamp-1 max-w-xl font-mono text-xs text-[var(--ink-dim)]">
                          {p.bio}
                        </p>
                      )}

                      {p.sections.length > 0 && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          {p.sections.map((sec) => {
                            const cat = matchCategoryByName(sec);
                            return (
                              <span key={sec} className="tag">
                                <Icon name={cat?.icon ?? "link"} size={10} />
                                {sec}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                    <CopyLinkButton value={hubUrl} label="COPY" className="btn btn-ghost btn-sm" />
                    <form action={togglePublished.bind(null, p.id)}>
                      <button type="submit" className="btn btn-ghost btn-sm">
                        {p.published ? "SET DRAFT" : "PUBLISH"}
                      </button>
                    </form>
                    {p.published && (
                      <a
                        href={`/${p.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-ghost btn-sm"
                      >
                        OPEN ↗
                      </a>
                    )}
                    <Link href={`/dashboard/pages/${p.id}`} className="btn btn-secondary btn-sm">
                      EDIT →
                    </Link>
                  </div>
                </div>

                {subs.length > 0 && (
                  <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)] pt-3 pb-4 sm:ml-[4.5rem]">
                    {subs.map((sub) => (
                      <li key={sub.id} className="flex flex-wrap items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                        <div className="flex min-w-0 items-baseline gap-2.5">
                          <span aria-hidden="true" className="font-mono text-xs text-[var(--ink-dim)]">
                            ↳
                          </span>
                          <div className="min-w-0">
                            <p className="font-display text-sm font-extrabold uppercase text-[#F4F2EE]">
                              {sub.title}
                            </p>
                            <p className="font-mono text-xs text-[var(--ink-muted)]">
                              /{p.slug}/{sub.slug} · {sub.links} LINKS · {sub.published ? "LIVE" : "DRAFT"}
                            </p>
                          </div>
                        </div>
                        <Link href={`/dashboard/pages/${sub.id}`} className="btn btn-ghost btn-sm">
                          EDIT →
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
