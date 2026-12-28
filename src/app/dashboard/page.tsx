import Link from "next/link";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { Icon } from "@/components/Icon";
import { NewPageForm } from "@/components/NewPageForm";
import { requireUser } from "@/lib/auth";
import { LINK_CATEGORIES, matchCategoryByName } from "@/lib/categories";
import { asUser } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { togglePublished } from "./actions";

export const metadata = { title: "My Hub · LinkHub" };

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

  // State A: First-time user — guide them straight into claiming their LinkHub address.
  if (roots.length === 0) {
    return (
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <div className="inline-flex flex-wrap items-center gap-2 self-start rounded-full border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-ink)]">
            <Icon name="sparkles" size={14} />
            Signed in as {user.email}
          </div>
          <h1 className="heading text-3xl font-extrabold sm:text-4xl">
            Let&rsquo;s claim your LinkHub
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-[var(--ink-muted)]">
            Welcome! Start by choosing the main address for all your projects, music, social profiles, and work. Once created, you can add unlimited links organized by category.
          </p>
        </div>

        <ol className="grid gap-3 sm:grid-cols-2">
          <li className="flex items-center gap-3 rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-soft)]/70 p-4">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-xs font-bold text-white">
              1
            </span>
            <div>
              <p className="text-sm font-bold text-[var(--ink)]">Set your hub address</p>
              <p className="text-xs text-[var(--ink-muted)]">Your single link for bios, projects &amp; sharing</p>
            </div>
          </li>
          <li className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/70 p-4 opacity-80">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] font-mono text-xs font-bold text-[var(--ink-muted)]">
              2
            </span>
            <div>
              <p className="text-sm font-bold text-[var(--ink)]">Add your links by category</p>
              <p className="text-xs text-[var(--ink-muted)]">Music, Social, Projects, Video, Shop &amp; more</p>
            </div>
          </li>
        </ol>

        <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="flex flex-col gap-4">
            <NewPageForm welcomeMode parentId={null} prefix={prefix} />
            <div className="card-muted flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  <Icon name="music" size={18} />
                </span>
                <div>
                  <p className="text-sm font-semibold">Releasing music?</p>
                  <p className="text-xs text-[var(--ink-muted)]">Auto-import Spotify, Apple Music &amp; Deezer links.</p>
                </div>
              </div>
              <Link href="/dashboard/new?import=music" className="btn btn-secondary btn-sm">
                Import music links <Icon name="arrow" size={13} />
              </Link>
            </div>
          </div>

          <aside className="card flex flex-col gap-4 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              What you can put inside
            </p>
            <div className="flex flex-wrap gap-2">
              {LINK_CATEGORIES.map((c) => (
                <span
                  key={c.id}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${c.accentBg} ${c.accentText}`}
                >
                  <Icon name={c.icon} size={12} />
                  {c.name}
                </span>
              ))}
            </div>
            <div className="mt-1 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e04f2f] to-[#f59e0b] font-display text-lg font-bold text-white">
                  Y
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-base font-bold">Your Name</p>
                  <p className="truncate font-mono text-xs text-[var(--ink-muted)]">{prefix}your-address</p>
                </div>
              </div>
              <div className="mt-3 flex flex-col gap-2">
                {["Featured Project", "Music Profile", "Social Network"].map((label) => (
                  <div
                    key={label}
                    className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold"
                  >
                    <span>{label}</span>
                    <Icon name="arrowUpRight" size={13} className="text-[var(--ink-muted)]" />
                  </div>
                ))}
              </div>
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              Zero ads, zero tracking cookies, and you can edit or reorder everything anytime.
            </p>
          </aside>
        </div>
      </div>
    );
  }

  // State B: Returning user — their LinkHub profile loads right away!
  const [primary, ...others] = roots;
  const subPagesOf = (id: string) => pages.filter((p) => p.parent_id === id);
  const primarySubs = subPagesOf(primary.id);
  const primaryClicks = clicksByPage.get(primary.id) ?? 0;
  const primaryUrl = `${base}/${primary.slug}`;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-[var(--teal-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--teal)]">
            <Icon name="check" size={13} />
            Welcome back — your LinkHub is loaded
          </span>
          <h1 className="heading text-3xl font-extrabold">Your Hub Studio</h1>
          <p className="muted">Manage your links by category, track clicks, and keep your public address up to date.</p>
        </div>
        <Link href="/dashboard/new" className="btn btn-secondary">
          <Icon name="plus" size={15} /> Create another hub
        </Link>
      </div>

      {/* Primary Loaded Profile Command Card */}
      <section className="card overflow-hidden">
        <div className="h-2 w-full bg-gradient-to-r from-[#e04f2f] via-[#f59e0b] to-[#0f766e]" />
        <div className="flex flex-col gap-6 p-5 sm:p-7">
          <div className="flex flex-wrap items-start gap-4">
            {primary.profile_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- own storage URL
              <img
                src={primary.profile_url}
                alt={`${primary.title} picture`}
                className="size-16 shrink-0 rounded-2xl object-cover ring-2 ring-[var(--border)] sm:size-20"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e04f2f] to-[#f59e0b] font-display text-2xl font-extrabold text-white shadow-sm sm:size-20 sm:text-3xl"
              >
                {Array.from(primary.title)[0]?.toUpperCase()}
              </span>
            )}

            <div className="min-w-0 flex-1 basis-56">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="heading truncate text-2xl font-extrabold">{primary.title}</h2>
                <span
                  className={`chip ${
                    primary.published
                      ? "bg-[var(--teal-soft)] text-[var(--teal)]"
                      : "bg-[var(--surface-muted)] text-[var(--ink-muted)]"
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${primary.published ? "bg-[var(--teal)]" : "bg-[var(--ink-muted)]"}`}
                  />
                  {primary.published ? "Published" : "Draft"}
                </span>
              </div>
              {primary.bio && (
                <p className="mt-1 line-clamp-2 max-w-xl text-sm text-[var(--ink-muted)]">{primary.bio}</p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--ink)]">
                  <Icon name="globe" size={13} className="text-[var(--ink-muted)]" />
                  {prefix}
                  {primary.slug}
                </span>
                <CopyLinkButton value={primaryUrl} />
                <form action={togglePublished.bind(null, primary.id)}>
                  <button type="submit" className="btn btn-ghost btn-sm">
                    <Icon name={primary.published ? "eyeOff" : "eye"} size={14} />
                    {primary.published ? "Unpublish" : "Publish live"}
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* 4-stat summary strip */}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
                <Icon name="link" size={13} /> Links
              </dt>
              <dd className="mt-1 font-mono text-2xl font-bold tabular-nums">{primary.links}</dd>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
                <Icon name="layers" size={13} /> Categories
              </dt>
              <dd className="mt-1 font-mono text-2xl font-bold tabular-nums">{primary.sections.length}</dd>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
                <Icon name="photo" size={13} /> Photos
              </dt>
              <dd className="mt-1 font-mono text-2xl font-bold tabular-nums">{primary.photos}</dd>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
                <Icon name="chart" size={13} /> Clicks (30d)
              </dt>
              <dd className="mt-1 font-mono text-2xl font-bold tabular-nums">{primaryClicks}</dd>
            </div>
          </dl>

          {/* Active categories strip */}
          {primary.sections.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[var(--ink-muted)]">Active categories:</span>
              {primary.sections.map((sec) => {
                const cat = matchCategoryByName(sec);
                return (
                  <span
                    key={sec}
                    className={`chip ${cat ? `${cat.accentBg} ${cat.accentText}` : "bg-[var(--surface-muted)] text-[var(--ink-muted)]"}`}
                  >
                    <Icon name={cat?.icon ?? "link"} size={12} />
                    {sec}
                  </span>
                );
              })}
            </div>
          )}

          {/* Primary action row */}
          <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--border)] pt-5">
            <Link href={`/dashboard/pages/${primary.id}`} className="btn btn-primary">
              <Icon name="edit" size={15} /> Manage Links &amp; Design
            </Link>
            <Link href={`/dashboard/pages/${primary.id}#add-link`} className="btn btn-secondary">
              <Icon name="plus" size={15} /> Add a link
            </Link>
            {primary.published && (
              <a
                href={`/${primary.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost sm:ml-auto"
              >
                Open live hub <Icon name="external" size={14} />
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Sub-pages of primary hub */}
      {primarySubs.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="heading text-lg font-bold">Sub-pages inside {primary.title}</h2>
            <Link href={`/dashboard/new?parent=${primary.id}`} className="btn btn-ghost btn-sm">
              <Icon name="plus" size={14} /> Add sub-page
            </Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {primarySubs.map((sub) => (
              <li key={sub.id} className="card flex items-center gap-3 p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
                  <Icon name="layers" size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{sub.title}</p>
                  <p className="truncate font-mono text-xs text-[var(--ink-muted)]">
                    /{primary.slug}/{sub.slug} · {sub.links} links
                  </p>
                </div>
                <Link href={`/dashboard/pages/${sub.id}`} className="btn btn-secondary btn-sm">
                  Edit
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Additional root hubs */}
      {others.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="heading text-lg font-bold">Your other hubs</h2>
          <ul className="flex flex-col gap-3">
            {others.map((p) => {
              const inside = subPagesOf(p.id).length;
              return (
                <li key={p.id} className="card flex flex-wrap items-center gap-3 p-4">
                  {p.profile_url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- own storage URL
                    <img src={p.profile_url} alt="" className="size-12 rounded-xl object-cover" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="flex size-12 items-center justify-center rounded-xl bg-[var(--surface-muted)] font-display text-lg font-bold text-[var(--ink)]"
                    >
                      {Array.from(p.title)[0]?.toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      <span className="truncate">{p.title}</span>
                      <span
                        className={`chip ${
                          p.published
                            ? "bg-[var(--teal-soft)] text-[var(--teal)]"
                            : "bg-[var(--surface-muted)] text-[var(--ink-muted)]"
                        }`}
                      >
                        {p.published ? "Published" : "Draft"}
                      </span>
                    </p>
                    <p className="truncate font-mono text-xs text-[var(--ink-muted)]">
                      /{p.slug} · {p.links} {p.links === 1 ? "link" : "links"}
                      {inside > 0 && ` · ${inside} sub-pages`} · {clicksByPage.get(p.id) ?? 0} clicks
                    </p>
                  </div>
                  <div className="ml-auto flex gap-2">
                    {p.published && (
                      <a href={`/${p.slug}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                        View
                      </a>
                    )}
                    <Link href={`/dashboard/pages/${p.id}`} className="btn btn-primary btn-sm">
                      <Icon name="edit" size={14} /> Manage
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
