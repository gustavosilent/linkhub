"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { PlatformIcon } from "@/components/PlatformIcon";
import { QuotaCountdown } from "@/components/QuotaCountdown";
import { categoryForPlatform, matchCategoryByName } from "@/lib/categories";
import { PLATFORM_LABELS, type Platform } from "@/lib/discovery/types";
import { setRemoved, setSuspended } from "@/app/admin/actions";

export interface AdminUserRow {
  id: string;
  email: string;
  joined: string;
  suspended: boolean;
  pages: number;
  clicks: number;
}
export interface AdminPageRow {
  id: string;
  path: string;
  title: string;
  email: string;
  published: boolean;
  removed: boolean;
  clicks: number;
  createdAt: string;
}
export interface AdminLinkRow {
  id: string;
  page_id: string;
  label: string;
  url: string;
  platform: string;
  section: string | null;
  hidden: boolean;
  featured: boolean;
  removed: boolean;
  clicks: number;
}
export interface AdminPhotoRow {
  id: string;
  page_id: string;
  url: string;
  caption: string | null;
  removed: boolean;
}
export interface AdminMailSummary {
  total: number;
  signups: number;
  month: number;
  dailyLimit: number;
  monthlyLimit: number;
  dailyResetsAt: number;
  monthResetsAt: number;
}
export interface AdminClickSummary {
  last7d: number;
  last30d: number;
}

type Tab = "overview" | "users" | "pages" | "moderation";

function quotaBarColor(pct: number): string {
  if (pct >= 90) return "bg-red-500";
  if (pct >= 70) return "bg-amber-500";
  return "bg-[var(--teal)]";
}

export function AdminConsole({
  users,
  pages,
  links,
  photos,
  mail,
  clickSummary,
  signOutAction,
}: {
  users: AdminUserRow[];
  pages: AdminPageRow[];
  links: AdminLinkRow[];
  photos: AdminPhotoRow[];
  mail: AdminMailSummary;
  clickSummary: AdminClickSummary;
  signOutAction: () => Promise<void>;
}) {
  const [tab, setTab] = useState<Tab>("overview");
  const [userSearch, setUserSearch] = useState("");
  const [userFilter, setUserFilter] = useState<"all" | "active" | "suspended" | "hubs" | "empty">("all");
  const [pageSearch, setPageSearch] = useState("");
  const [pageFilter, setPageFilter] = useState<"all" | "published" | "draft" | "removed" | "photos">("all");

  const suspendedUsers = users.filter((u) => u.suspended);
  const removedPages = pages.filter((p) => p.removed);
  const removedLinks = links.filter((l) => l.removed);
  const removedPhotos = photos.filter((f) => f.removed);
  const hiddenLinks = links.filter((l) => l.hidden);
  const publishedPages = pages.filter((p) => p.published);
  const draftPages = pages.filter((p) => !p.published);
  const totalClicks = pages.reduce((n, p) => n + p.clicks, 0);
  const moderationFlags =
    suspendedUsers.length + removedPages.length + removedLinks.length + removedPhotos.length;

  const dailyPct = Math.min(100, Math.round((mail.total / Math.max(1, mail.dailyLimit)) * 100));
  const monthlyPct = Math.min(100, Math.round((mail.month / Math.max(1, mail.monthlyLimit)) * 100));

  // Platform & Category distribution
  const catCounts = new Map<string, number>();
  for (const l of links) {
    const cat = matchCategoryByName(l.section)?.name ?? categoryForPlatform(l.platform as Platform)?.name ?? "Uncategorized";
    catCounts.set(cat, (catCounts.get(cat) ?? 0) + 1);
  }
  const topCategories = [...catCounts.entries()].sort((a, b) => b[1] - a[1]);
  const maxCatCount = Math.max(1, topCategories[0]?.[1] ?? 1);

  const topPages = [...pages].sort((a, b) => b.clicks - a.clicks).slice(0, 6);
  const maxPageClicks = Math.max(1, topPages[0]?.clicks ?? 1);

  const linksByPage = new Map<string, AdminLinkRow[]>();
  for (const l of links) {
    const list = linksByPage.get(l.page_id) ?? [];
    list.push(l);
    linksByPage.set(l.page_id, list);
  }
  const photosByPage = new Map<string, AdminPhotoRow[]>();
  for (const f of photos) {
    const list = photosByPage.get(f.page_id) ?? [];
    list.push(f);
    photosByPage.set(f.page_id, list);
  }
  const pageById = new Map(pages.map((p) => [p.id, p]));

  const filteredUsers = users.filter((u) => {
    if (userSearch.trim() && !u.email.toLowerCase().includes(userSearch.trim().toLowerCase())) return false;
    if (userFilter === "active") return !u.suspended;
    if (userFilter === "suspended") return u.suspended;
    if (userFilter === "hubs") return u.pages > 0;
    if (userFilter === "empty") return u.pages === 0;
    return true;
  });

  const filteredPages = pages.filter((p) => {
    const q = pageSearch.trim().toLowerCase();
    if (q) {
      const pLinks = linksByPage.get(p.id) ?? [];
      const matchesMeta =
        p.path.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q);
      const matchesLink = pLinks.some(
        (l) => l.label.toLowerCase().includes(q) || l.url.toLowerCase().includes(q),
      );
      if (!matchesMeta && !matchesLink) return false;
    }
    if (pageFilter === "published") return p.published && !p.removed;
    if (pageFilter === "draft") return !p.published;
    if (pageFilter === "removed") return p.removed;
    if (pageFilter === "photos") return (photosByPage.get(p.id)?.length ?? 0) > 0;
    return true;
  });

  return (
    <div className="flex flex-col gap-7">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="heading text-3xl font-extrabold">Admin Console</h1>
            <span className="chip bg-[var(--teal-soft)] text-[var(--teal)]">
              <Icon name="shield" size={12} /> Moderation scope
            </span>
          </div>
          <p className="muted">Platform health, Resend quota telemetry, users, and content moderation.</p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/" target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
            Public site <Icon name="external" size={13} />
          </a>
          <form action={signOutAction}>
            <button className="btn btn-secondary btn-sm" type="submit">
              <Icon name="logOut" size={14} /> Sign out
            </button>
          </form>
        </div>
      </header>

      {/* 6-Card KPI Grid */}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="card p-4">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
            <Icon name="users" size={13} /> Users
          </dt>
          <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums">{users.length}</dd>
          {suspendedUsers.length > 0 && (
            <p className="mt-0.5 text-[11px] font-semibold text-[var(--danger)]">{suspendedUsers.length} suspended</p>
          )}
        </div>

        <div className="card p-4">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
            <Icon name="layers" size={13} /> Hubs &amp; pages
          </dt>
          <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums">{pages.length}</dd>
          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
            {publishedPages.length} live · {draftPages.length} draft
          </p>
        </div>

        <div className="card p-4">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
            <Icon name="link" size={13} /> Links
          </dt>
          <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums">{links.length}</dd>
          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
            {hiddenLinks.length} hidden · {removedLinks.length} removed
          </p>
        </div>

        <div className="card p-4">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
            <Icon name="photo" size={13} /> Photos
          </dt>
          <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums">{photos.length}</dd>
          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
            {removedPhotos.length} removed
          </p>
        </div>

        <div className="card p-4">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
            <Icon name="activity" size={13} /> Total clicks
          </dt>
          <dd className="mt-1.5 font-mono text-2xl font-bold tabular-nums">{totalClicks}</dd>
          <p className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
            {clickSummary.last7d} 7d · {clickSummary.last30d} 30d
          </p>
        </div>

        <div className={`card p-4 ${moderationFlags > 0 ? "border-red-300/60 bg-[var(--danger-soft)]/30" : ""}`}>
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
            <Icon name="alert" size={13} className={moderationFlags > 0 ? "text-[var(--danger)]" : undefined} /> Flags
          </dt>
          <dd className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${moderationFlags > 0 ? "text-[var(--danger)]" : ""}`}>
            {moderationFlags}
          </dd>
          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">active actions</p>
        </div>
      </dl>

      {/* Resend Email Quota Health */}
      <section className="card grid gap-5 p-5 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Icon name="mail" size={15} className="text-[var(--accent)]" />
              Resend Daily Quota
            </h2>
            <span className="font-mono text-xs font-bold tabular-nums">
              {mail.total} / {mail.dailyLimit} <span className="text-[var(--ink-muted)]">({dailyPct}%)</span>
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-muted)]">
            <div className={`h-full rounded-full transition-all ${quotaBarColor(dailyPct)}`} style={{ width: `${Math.max(2, dailyPct)}%` }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <span>{mail.signups} sent to new addresses today</span>
            <span className="text-[11px]"><QuotaCountdown resetsAt={mail.dailyResetsAt} /></span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Icon name="chart" size={15} className="text-[var(--teal)]" />
              Resend Monthly Quota
            </h2>
            <span className="font-mono text-xs font-bold tabular-nums">
              {mail.month} / {mail.monthlyLimit} <span className="text-[var(--ink-muted)]">({monthlyPct}%)</span>
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-muted)]">
            <div className={`h-full rounded-full transition-all ${quotaBarColor(monthlyPct)}`} style={{ width: `${Math.max(2, monthlyPct)}%` }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <span>Free-plan safety cap (90% buffer)</span>
            <span className="text-[11px]"><QuotaCountdown resetsAt={mail.monthResetsAt} /></span>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div role="tablist" aria-label="Admin sections" className="flex flex-wrap gap-1.5 border-b border-[var(--border)] pb-3">
        {(
          [
            ["overview", "Overview", "chart", null],
            ["users", "Users", "users", users.length],
            ["pages", "Pages & Content", "layers", pages.length],
            ["moderation", "Moderation Queue", "shield", moderationFlags],
          ] as const
        ).map(([id, label, icon, count]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                active
                  ? "bg-[var(--ink)] text-[var(--bg)] shadow-xs"
                  : "text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
              }`}
            >
              <Icon name={icon} size={15} />
              <span>{label}</span>
              {count !== null && (
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                    active ? "bg-white/20 text-white" : id === "moderation" && count > 0 ? "bg-[var(--danger-soft)] text-[var(--danger)]" : "bg-[var(--surface-muted)] text-[var(--ink-muted)]"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab: Overview */}
      {tab === "overview" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card flex flex-col gap-4 p-5">
            <h2 className="heading text-lg font-bold">Top performing hubs</h2>
            {topPages.length === 0 ? (
              <p className="muted">No hubs created yet.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {topPages.map((p) => {
                  const pct = Math.max(4, Math.round((p.clicks / maxPageClicks) * 100));
                  return (
                    <li key={p.id} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex min-w-0 items-center gap-2">
                          <a
                            href={`/${p.path}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="truncate font-mono text-xs font-bold text-[var(--accent-ink)] hover:underline"
                          >
                            /{p.path}
                          </a>
                          <span className="truncate font-medium text-[var(--ink)]">{p.title}</span>
                          {!p.published && <span className="chip bg-[var(--surface-muted)] text-[var(--ink-muted)]">Draft</span>}
                        </div>
                        <span className="shrink-0 font-mono text-xs font-bold tabular-nums">{p.clicks} clicks</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                        <div className="h-full rounded-full bg-gradient-to-r from-[#e04f2f] to-[#f59e0b]" style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card flex flex-col gap-4 p-5">
            <h2 className="heading text-lg font-bold">Category distribution</h2>
            {topCategories.length === 0 ? (
              <p className="muted">No links yet.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {topCategories.map(([cat, count]) => {
                  const pct = Math.max(6, Math.round((count / maxCatCount) * 100));
                  const info = matchCategoryByName(cat);
                  return (
                    <li key={cat} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="inline-flex items-center gap-2 font-semibold">
                          <Icon name={info?.icon ?? "link"} size={14} className="text-[var(--ink-muted)]" />
                          {cat}
                        </span>
                        <span className="font-mono text-xs text-[var(--ink-muted)]">{count} links</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                        <div className="h-full rounded-full bg-[var(--teal)]" style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card flex flex-col gap-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="heading text-lg font-bold">Recent sign-ups</h2>
              <button type="button" onClick={() => setTab("users")} className="text-xs font-semibold text-[var(--accent-ink)] hover:underline">
                View all →
              </button>
            </div>
            <ul className="flex flex-col divide-y divide-[var(--border)]/70">
              {users.slice(0, 5).map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-semibold">{u.email}</p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Joined {u.joined} · {u.pages} {u.pages === 1 ? "page" : "pages"}
                    </p>
                  </div>
                  {u.suspended ? (
                    <span className="chip bg-[var(--danger-soft)] text-[var(--danger)]">Suspended</span>
                  ) : (
                    <span className="chip bg-[var(--teal-soft)] text-[var(--teal)]">Active</span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="card flex flex-col gap-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="heading text-lg font-bold">Moderation summary</h2>
              <button type="button" onClick={() => setTab("moderation")} className="text-xs font-semibold text-[var(--accent-ink)] hover:underline">
                Open queue →
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-[var(--bg)] p-3">
                <dt className="text-xs text-[var(--ink-muted)]">Suspended users</dt>
                <dd className="mt-1 font-mono text-xl font-bold">{suspendedUsers.length}</dd>
              </div>
              <div className="rounded-xl bg-[var(--bg)] p-3">
                <dt className="text-xs text-[var(--ink-muted)]">Removed pages</dt>
                <dd className="mt-1 font-mono text-xl font-bold">{removedPages.length}</dd>
              </div>
              <div className="rounded-xl bg-[var(--bg)] p-3">
                <dt className="text-xs text-[var(--ink-muted)]">Removed links</dt>
                <dd className="mt-1 font-mono text-xl font-bold">{removedLinks.length}</dd>
              </div>
              <div className="rounded-xl bg-[var(--bg)] p-3">
                <dt className="text-xs text-[var(--ink-muted)]">Removed photos</dt>
                <dd className="mt-1 font-mono text-xl font-bold">{removedPhotos.length}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {/* Tab: Users */}
      {tab === "users" && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 basis-60">
              <Icon name="search" size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by email…"
                aria-label="Search users"
                className="input pl-10"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "All"],
                  ["active", "Active"],
                  ["suspended", "Suspended"],
                  ["hubs", "With hubs"],
                  ["empty", "No hubs"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setUserFilter(key)}
                  className={`chip cursor-pointer px-3 py-1.5 transition ${
                    userFilter === key
                      ? "bg-[var(--accent)] text-white"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="card overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead className="border-b border-[var(--border)] text-left text-xs uppercase tracking-wider text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Joined</th>
                  <th className="px-4 py-3 text-right font-semibold">Pages</th>
                  <th className="px-4 py-3 text-right font-semibold">Clicks</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]/70">
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--ink-muted)]">
                      No matching users.
                    </td>
                  </tr>
                )}
                {filteredUsers.map((u) => (
                  <tr key={u.id} className={u.suspended ? "bg-[var(--danger-soft)]/25" : undefined}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{u.email}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--ink-muted)]">{u.joined}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{u.pages}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{u.clicks}</td>
                    <td className="px-4 py-3">
                      {u.suspended ? (
                        <span className="chip bg-[var(--danger-soft)] text-[var(--danger)]">Suspended</span>
                      ) : (
                        <span className="chip bg-[var(--teal-soft)] text-[var(--teal)]">Active</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <form action={setSuspended.bind(null, u.id, !u.suspended)} className="inline">
                        <button className={`btn btn-sm ${u.suspended ? "btn-secondary" : "btn-ghost text-[var(--danger)]"}`}>
                          <Icon name={u.suspended ? "restore" : "ban"} size={13} />
                          {u.suspended ? "Restore" : "Suspend"}
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab: Pages & Content */}
      {tab === "pages" && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 basis-60">
              <Icon name="search" size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                value={pageSearch}
                onChange={(e) => setPageSearch(e.target.value)}
                placeholder="Search by slug, title, owner email, or link URL…"
                aria-label="Search pages and links"
                className="input pl-10"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "All"],
                  ["published", "Published"],
                  ["draft", "Draft"],
                  ["removed", "Removed"],
                  ["photos", "Has photos"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPageFilter(key)}
                  className={`chip cursor-pointer px-3 py-1.5 transition ${
                    pageFilter === key
                      ? "bg-[var(--accent)] text-white"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredPages.length === 0 ? (
            <div className="card-muted p-8 text-center text-sm text-[var(--ink-muted)]">No matching pages found.</div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {filteredPages.map((p) => {
                const pLinks = linksByPage.get(p.id) ?? [];
                const pPhotos = photosByPage.get(p.id) ?? [];
                return (
                  <details key={p.id} className="card p-4 text-sm">
                    <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[var(--accent-ink)]">/{p.path}</span>
                      <span className="font-semibold">{p.title}</span>
                      <span className={`chip ${p.published ? "bg-[var(--teal-soft)] text-[var(--teal)]" : "bg-[var(--surface-muted)] text-[var(--ink-muted)]"}`}>
                        {p.published ? "Published" : "Draft"}
                      </span>
                      {p.removed && <span className="chip bg-[var(--danger-soft)] text-[var(--danger)]">Removed</span>}
                      <span className="ml-auto font-mono text-xs text-[var(--ink-muted)]">
                        {p.email} · {pLinks.length} links · {pPhotos.length} photos · {p.clicks} clicks
                      </span>
                    </summary>

                    <div className="mt-4 flex flex-col gap-3 border-t border-[var(--border)] pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <form action={setRemoved.bind(null, "page", p.id, !p.removed)}>
                          <button className={`btn btn-sm ${p.removed ? "btn-secondary" : "btn-danger"}`}>
                            <Icon name={p.removed ? "restore" : "ban"} size={13} />
                            {p.removed ? "Restore page" : "Remove page"}
                          </button>
                        </form>
                        {p.published && !p.removed && (
                          <a href={`/${p.path}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
                            Open /{p.path} <Icon name="external" size={13} />
                          </a>
                        )}
                      </div>

                      {pLinks.map((l) => (
                        <div key={l.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5">
                          <PlatformIcon platform={l.platform} size={32} />
                          <div className="min-w-0 flex-1 basis-44">
                            <p className="flex flex-wrap items-center gap-1.5 font-semibold">
                              <span className="truncate">{l.label}</span>
                              {l.section && <span className="chip bg-[var(--surface-muted)] text-[var(--ink-muted)]">{l.section}</span>}
                              {l.featured && <span className="chip bg-[var(--amber-soft)] text-amber-800 dark:text-amber-300">Featured</span>}
                              {l.hidden && <span className="chip bg-[var(--surface-muted)] text-[var(--ink-muted)]">Hidden</span>}
                              {l.removed && <span className="chip bg-[var(--danger-soft)] text-[var(--danger)]">Removed</span>}
                            </p>
                            <p className="truncate font-mono text-[11px] text-[var(--ink-muted)]">
                              {PLATFORM_LABELS[l.platform as Platform] ?? "Link"} · {l.url} · {l.clicks} clicks
                            </p>
                          </div>
                          <form action={setRemoved.bind(null, "link", l.id, !l.removed)}>
                            <button className="btn btn-secondary btn-sm">
                              {l.removed ? "Restore" : "Remove"}
                            </button>
                          </form>
                        </div>
                      ))}

                      {pPhotos.length > 0 && (
                        <ul className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4 md:grid-cols-6">
                          {pPhotos.map((f) => (
                            <li key={f.id} className="flex flex-col gap-1.5">
                              <a href={f.url} target="_blank" rel="noopener noreferrer">
                                {/* eslint-disable-next-line @next/next/no-img-element -- own storage URL, moderation preview */}
                                <img
                                  src={f.url}
                                  alt={f.caption ?? "Photo"}
                                  loading="lazy"
                                  className={`aspect-square w-full rounded-xl object-cover ${f.removed ? "opacity-40 ring-2 ring-red-500" : ""}`}
                                />
                              </a>
                              <form action={setRemoved.bind(null, "photo", f.id, !f.removed)}>
                                <button className="btn btn-secondary btn-sm w-full">
                                  {f.removed ? "Restore" : "Remove"}
                                </button>
                              </form>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </details>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab: Moderation Queue */}
      {tab === "moderation" && (
        <section className="flex flex-col gap-5">
          {moderationFlags === 0 ? (
            <div className="card-muted flex flex-col items-center gap-2 p-10 text-center">
              <Icon name="shield" size={28} className="text-[var(--teal)]" />
              <p className="font-semibold">All clear</p>
              <p className="muted">There are currently no suspended users or removed items.</p>
            </div>
          ) : (
            <>
              {suspendedUsers.length > 0 && (
                <div className="card flex flex-col gap-3 p-5">
                  <h2 className="heading text-base font-bold">Suspended users ({suspendedUsers.length})</h2>
                  <ul className="flex flex-col gap-2">
                    {suspendedUsers.map((u) => (
                      <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-300/40 bg-[var(--danger-soft)]/30 p-3 text-sm">
                        <span className="font-mono text-xs font-semibold">{u.email}</span>
                        <form action={setSuspended.bind(null, u.id, false)}>
                          <button className="btn btn-secondary btn-sm">
                            <Icon name="restore" size={13} /> Restore user
                          </button>
                        </form>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {removedPages.length > 0 && (
                <div className="card flex flex-col gap-3 p-5">
                  <h2 className="heading text-base font-bold">Removed pages ({removedPages.length})</h2>
                  <ul className="flex flex-col gap-2">
                    {removedPages.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-300/40 bg-[var(--danger-soft)]/30 p-3 text-sm">
                        <span>
                          <strong className="font-mono text-xs">/{p.path}</strong> · {p.title}{" "}
                          <span className="text-xs text-[var(--ink-muted)]">({p.email})</span>
                        </span>
                        <form action={setRemoved.bind(null, "page", p.id, false)}>
                          <button className="btn btn-secondary btn-sm">Restore page</button>
                        </form>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {removedLinks.length > 0 && (
                <div className="card flex flex-col gap-3 p-5">
                  <h2 className="heading text-base font-bold">Removed links ({removedLinks.length})</h2>
                  <ul className="flex flex-col gap-2">
                    {removedLinks.map((l) => {
                      const parent = pageById.get(l.page_id);
                      return (
                        <li key={l.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-red-300/40 bg-[var(--danger-soft)]/30 p-3 text-sm">
                          <PlatformIcon platform={l.platform} size={28} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold">{l.label}</p>
                            <p className="truncate font-mono text-xs text-[var(--ink-muted)]">
                              {parent ? `/${parent.path} · ` : ""}{l.url}
                            </p>
                          </div>
                          <form action={setRemoved.bind(null, "link", l.id, false)}>
                            <button className="btn btn-secondary btn-sm">Restore link</button>
                          </form>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {removedPhotos.length > 0 && (
                <div className="card flex flex-col gap-3 p-5">
                  <h2 className="heading text-base font-bold">Removed photos ({removedPhotos.length})</h2>
                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {removedPhotos.map((f) => (
                      <li key={f.id} className="flex flex-col gap-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element -- own storage URL */}
                        <img src={f.url} alt={f.caption ?? "Removed photo"} className="aspect-square w-full rounded-xl object-cover opacity-50" />
                        <form action={setRemoved.bind(null, "photo", f.id, false)}>
                          <button className="btn btn-secondary btn-sm w-full">Restore</button>
                        </form>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
