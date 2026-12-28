import Link from "next/link";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { Icon } from "@/components/Icon";
import { NewPageForm } from "@/components/NewPageForm";
import { requireUser } from "@/lib/auth";
import { matchCategoryByName } from "@/lib/categories";
import { asUser } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { togglePublished } from "./actions";

export const metadata = { title: "Hub" };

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

  // State B: Returning user — profile loaded immediately.
  const [primary, ...others] = roots;
  const subPagesOf = (id: string) => pages.filter((p) => p.parent_id === id);
  const primarySubs = subPagesOf(primary.id);
  const primaryClicks = clicksByPage.get(primary.id) ?? 0;
  const primaryUrl = `${base}/${primary.slug}`;

  return (
    <div className="flex flex-col gap-10">
      {/* Top Identity Band */}
      <section className="flex flex-col gap-6 border-b border-[var(--line)] pb-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-5">
            {primary.profile_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- own storage URL
              <img
                src={primary.profile_url}
                alt={primary.title}
                className="size-16 shrink-0 border border-[var(--line-strong)] object-cover sm:size-20"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex size-16 shrink-0 items-center justify-center border border-[var(--line-strong)] bg-[var(--surface-2)] font-display text-3xl font-black uppercase text-[#F4F2EE] sm:size-20"
              >
                {Array.from(primary.title)[0]?.toUpperCase()}
              </span>
            )}

            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <p className="kicker">
                  <span className={primary.published ? "text-[#22C55E]" : "text-[var(--ink-dim)]"}>●</span>{" "}
                  {primary.published ? "LIVE" : "DRAFT"}
                </p>
                <span className="font-mono text-xs text-[var(--ink-muted)]">/{primary.slug}</span>
              </div>
              <h1 className="poster break-words text-4xl sm:text-6xl">{primary.title}</h1>
              {primary.bio && (
                <p className="max-w-xl font-mono text-xs leading-relaxed text-[var(--ink-muted)]">
                  {primary.bio}
                </p>
              )}
            </div>
          </div>

          <Link href="/dashboard/new" className="btn btn-secondary btn-sm">
            + NEW HUB
          </Link>
        </div>

        {/* Action Row */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href={`/dashboard/pages/${primary.id}`} className="btn btn-primary">
            <span className="dot-red" aria-hidden="true" />
            EDIT HUB →
          </Link>
          <Link href={`/dashboard/pages/${primary.id}#add-link`} className="btn btn-secondary">
            + ADD LINK
          </Link>
          <CopyLinkButton value={primaryUrl} className="btn btn-secondary" />
          <form action={togglePublished.bind(null, primary.id)}>
            <button type="submit" className="btn btn-ghost">
              {primary.published ? "SET DRAFT" : "PUBLISH"}
            </button>
          </form>
          {primary.published && (
            <a
              href={`/${primary.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost sm:ml-auto"
            >
              OPEN ↗
            </a>
          )}
        </div>
      </section>

      {/* Exposed 4-cell KPI Grid */}
      <dl className="grid grid-cols-2 border border-[var(--line)] sm:grid-cols-4">
        {[
          ["01", "LINKS", primary.links],
          ["02", "CATEGORIES", primary.sections.length],
          ["03", "PHOTOS", primary.photos],
          ["04", "CLICKS 30D", primaryClicks],
        ].map(([num, label, value], i) => (
          <div
            key={label}
            className={`bg-[var(--surface)] p-5 ${
              i < 3 ? "border-b border-[var(--line)] sm:border-r sm:border-b-0" : ""
            } ${i === 0 ? "border-r sm:border-r" : ""} ${i === 2 ? "border-r sm:border-r" : ""}`}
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

      {/* Active Categories */}
      {primary.sections.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="kicker mr-2">CATEGORIES /</span>
          {primary.sections.map((sec) => {
            const cat = matchCategoryByName(sec);
            return (
              <span key={sec} className="tag">
                <Icon name={cat?.icon ?? "link"} size={11} />
                {sec}
              </span>
            );
          })}
        </div>
      )}

      {/* Sub-pages Table */}
      {primarySubs.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-[var(--line)] pb-2.5">
            <h2 className="kicker">
              <span className="text-[#FF2A1F]">05</span> / SUB-PAGES ({primarySubs.length})
            </h2>
            <Link
              href={`/dashboard/new?parent=${primary.id}`}
              className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] hover:text-[#F4F2EE]"
            >
              + ADD
            </Link>
          </div>
          <ul className="divide-y divide-[var(--line)] border-b border-[var(--line)]">
            {primarySubs.map((sub) => (
              <li key={sub.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="font-display text-lg font-extrabold uppercase">{sub.title}</p>
                  <p className="font-mono text-xs text-[var(--ink-muted)]">
                    /{primary.slug}/{sub.slug} · {sub.links} LINKS · {sub.published ? "LIVE" : "DRAFT"}
                  </p>
                </div>
                <Link href={`/dashboard/pages/${sub.id}`} className="btn btn-secondary btn-sm">
                  EDIT →
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Additional Hubs */}
      {others.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="kicker border-b border-[var(--line)] pb-2.5">
            OTHER HUBS ({others.length})
          </h2>
          <ul className="divide-y divide-[var(--line)] border-b border-[var(--line)]">
            {others.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-display text-lg font-extrabold uppercase">
                    <span>{p.title}</span>
                    <span className="tag">{p.published ? "LIVE" : "DRAFT"}</span>
                  </p>
                  <p className="font-mono text-xs text-[var(--ink-muted)]">
                    /{p.slug} · {p.links} LINKS · {clicksByPage.get(p.id) ?? 0} CLICKS
                  </p>
                </div>
                <div className="flex gap-2">
                  {p.published && (
                    <a href={`/${p.slug}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
                      OPEN ↗
                    </a>
                  )}
                  <Link href={`/dashboard/pages/${p.id}`} className="btn btn-secondary btn-sm">
                    EDIT →
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
