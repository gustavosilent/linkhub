"use client";

import { useState } from "react";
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
  if (pct >= 90) return "bg-[#FF2A1F]";
  if (pct >= 70) return "bg-[#F59E0B]";
  return "bg-[#F4F2EE]";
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
  const totalClicks = pages.reduce((n, p) => n + p.clicks, 0);
  const flags = suspendedUsers.length + removedPages.length + removedLinks.length + removedPhotos.length;

  const dailyPct = Math.min(100, Math.round((mail.total / Math.max(1, mail.dailyLimit)) * 100));
  const monthlyPct = Math.min(100, Math.round((mail.month / Math.max(1, mail.monthlyLimit)) * 100));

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
    <div className="flex flex-col gap-10">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-6">
        <div className="flex flex-col gap-2">
          <p className="kicker">
            <span className="text-[#FF2A1F]">●</span> LINKHUB / ADMIN · MODERATION SCOPE
          </p>
          <h1 className="poster text-5xl sm:text-6xl">
            CONTROL<span className="text-[#FF2A1F]">.</span>
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <a href="/" target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
            SITE ↗
          </a>
          <form action={signOutAction}>
            <button className="btn btn-secondary btn-sm" type="submit">
              SIGN OUT
            </button>
          </form>
        </div>
      </header>

      {/* 6-cell exposed KPI Grid */}
      <dl className="grid grid-cols-2 border border-[var(--line)] sm:grid-cols-3 lg:grid-cols-6">
        {[
          { num: "01", label: "USERS", val: users.length, sub: `${suspendedUsers.length} SUSP.` },
          { num: "02", label: "PAGES", val: pages.length, sub: `${publishedPages.length} LIVE` },
          { num: "03", label: "LINKS", val: links.length, sub: `${hiddenLinks.length} HIDDEN` },
          { num: "04", label: "PHOTOS", val: photos.length, sub: `${removedPhotos.length} REM.` },
          { num: "05", label: "CLICKS", val: totalClicks, sub: `${clickSummary.last7d} 7D · ${clickSummary.last30d} 30D` },
          { num: "06", label: "FLAGS", val: flags, sub: "ACTIVE", alert: flags > 0 },
        ].map((k, i) => (
          <div
            key={k.label}
            className={`p-4 ${k.alert ? "bg-[#FF2A1F]/10" : "bg-[var(--surface)]"} ${
              i < 5 ? "border-b border-[var(--line)] lg:border-r lg:border-b-0" : ""
            } ${i % 2 === 0 ? "border-r sm:border-r" : ""}`}
          >
            <dt className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              <span className="text-[#FF2A1F]">{k.num}</span> / {k.label}
            </dt>
            <dd className={`mt-2 font-display text-4xl font-black tabular-nums ${k.alert ? "text-[#FF2A1F]" : "text-[#F4F2EE]"}`}>
              {k.val}
            </dd>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-dim)]">{k.sub}</p>
          </div>
        ))}
      </dl>

      {/* Resend Quota Telemetry */}
      <section className="grid border border-[var(--line)] md:grid-cols-2">
        <div className="flex flex-col gap-3 border-b border-[var(--line)] bg-[var(--surface)] p-5 md:border-r md:border-b-0">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.12em]">
            <span className="font-bold text-[#F4F2EE]">RESEND / DAILY</span>
            <span className="tabular-nums text-[var(--ink-muted)]">
              <strong className="text-[#F4F2EE]">{mail.total}</strong> / {mail.dailyLimit} [{dailyPct}%]
            </span>
          </div>
          <div className="h-[3px] w-full bg-[var(--surface-2)]">
            <div className={`h-full ${quotaBarColor(dailyPct)}`} style={{ width: `${Math.max(2, dailyPct)}%` }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase text-[var(--ink-dim)]">
            <span>{mail.signups} NEW ADDRESSES</span>
            <QuotaCountdown resetsAt={mail.dailyResetsAt} />
          </div>
        </div>

        <div className="flex flex-col gap-3 bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.12em]">
            <span className="font-bold text-[#F4F2EE]">RESEND / MONTHLY</span>
            <span className="tabular-nums text-[var(--ink-muted)]">
              <strong className="text-[#F4F2EE]">{mail.month}</strong> / {mail.monthlyLimit} [{monthlyPct}%]
            </span>
          </div>
          <div className="h-[3px] w-full bg-[var(--surface-2)]">
            <div className={`h-full ${quotaBarColor(monthlyPct)}`} style={{ width: `${Math.max(2, monthlyPct)}%` }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase text-[var(--ink-dim)]">
            <span>90% SAFETY CAP</span>
            <QuotaCountdown resetsAt={mail.monthResetsAt} />
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div role="tablist" aria-label="Admin sections" className="flex flex-wrap gap-6 border-b border-[var(--line)]">
        {(
          [
            ["overview", "01", "OVERVIEW", null],
            ["users", "02", "USERS", users.length],
            ["pages", "03", "PAGES & CONTENT", pages.length],
            ["moderation", "04", "MODERATION", flags],
          ] as const
        ).map(([id, num, label, count]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-3 font-mono text-xs font-semibold uppercase tracking-[0.12em] transition ${
                active ? "border-[#FF2A1F] text-[#F4F2EE]" : "border-transparent text-[var(--ink-muted)] hover:text-[#F4F2EE]"
              }`}
            >
              <span className={active ? "text-[#FF2A1F]" : "text-[var(--ink-dim)]"}>{num}</span>
              <span>{label}</span>
              {count !== null && (
                <span className={id === "moderation" && count > 0 ? "text-[#FF2A1F]" : "text-[var(--ink-dim)]"}>
                  [{count}]
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab: Overview */}
      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="frame flex flex-col gap-4 p-6">
            <h2 className="kicker text-[#F4F2EE]">TOP HUBS</h2>
            <ul className="flex flex-col gap-4">
              {topPages.map((p) => {
                const pct = Math.max(3, Math.round((p.clicks / maxPageClicks) * 100));
                return (
                  <li key={p.id} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 font-mono text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <a href={`/${p.path}`} target="_blank" rel="noopener noreferrer" className="truncate font-bold text-[#F4F2EE] hover:text-[#FF2A1F]">
                          /{p.path}
                        </a>
                        {!p.published && <span className="tag">DRAFT</span>}
                      </div>
                      <span className="shrink-0 tabular-nums text-[var(--ink-muted)]">{p.clicks}</span>
                    </div>
                    <div className="h-[3px] w-full bg-[var(--surface-2)]">
                      <div className="h-full bg-[#FF2A1F]" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="frame flex flex-col gap-4 p-6">
            <h2 className="kicker text-[#F4F2EE]">CATEGORY MIX</h2>
            <ul className="flex flex-col gap-3.5">
              {topCategories.map(([cat, count]) => {
                const pct = Math.max(4, Math.round((count / maxCatCount) * 100));
                return (
                  <li key={cat} className="flex flex-col gap-1.5">
                    <div className="flex justify-between font-mono text-xs uppercase">
                      <span className="text-[#F4F2EE]">{cat}</span>
                      <span className="tabular-nums text-[var(--ink-muted)]">{count}</span>
                    </div>
                    <div className="h-[3px] w-full bg-[var(--surface-2)]">
                      <div className="h-full bg-[#F4F2EE]" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="frame flex flex-col gap-3 p-6">
            <div className="flex items-center justify-between">
              <h2 className="kicker text-[#F4F2EE]">RECENT SIGN-UPS</h2>
              <button type="button" onClick={() => setTab("users")} className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ink-muted)] hover:text-[#F4F2EE]">
                ALL →
              </button>
            </div>
            <ul className="divide-y divide-[var(--line)]">
              {users.slice(0, 5).map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-2 py-2.5 font-mono text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#F4F2EE]">{u.email}</p>
                    <p className="text-[10px] text-[var(--ink-dim)]">{u.joined} · {u.pages} PAGES</p>
                  </div>
                  <span className={u.suspended ? "border border-[#FF2A1F] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#FF2A1F]" : "tag"}>
                    {u.suspended ? "SUSPENDED" : "ACTIVE"}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="frame flex flex-col gap-3 p-6">
            <div className="flex items-center justify-between">
              <h2 className="kicker text-[#F4F2EE]">MODERATION</h2>
              <button type="button" onClick={() => setTab("moderation")} className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ink-muted)] hover:text-[#F4F2EE]">
                QUEUE →
              </button>
            </div>
            <dl className="grid grid-cols-2 border border-[var(--line)] font-mono">
              {[
                ["SUSPENDED", suspendedUsers.length],
                ["REM. PAGES", removedPages.length],
                ["REM. LINKS", removedLinks.length],
                ["REM. PHOTOS", removedPhotos.length],
              ].map(([l, v], i) => (
                <div key={l} className={`p-3.5 ${i < 2 ? "border-b border-[var(--line)]" : ""} ${i % 2 === 0 ? "border-r border-[var(--line)]" : ""}`}>
                  <dt className="text-[10px] text-[var(--ink-muted)]">{l}</dt>
                  <dd className="mt-1 font-display text-2xl font-black">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}

      {/* Tab: Users */}
      {tab === "users" && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="SEARCH EMAIL…"
              aria-label="Search users"
              className="input max-w-sm"
            />
            <div className="flex flex-wrap gap-1.5">
              {(["all", "active", "suspended", "hubs", "empty"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setUserFilter(key)}
                  className={`cursor-pointer border px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition ${
                    userFilter === key
                      ? "border-[#F4F2EE] bg-[#F4F2EE] text-[#080808]"
                      : "border-[var(--line)] text-[var(--ink-muted)] hover:border-[var(--line-strong)] hover:text-[#F4F2EE]"
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto border border-[var(--line)] bg-[var(--surface)]">
            <table className="w-full min-w-[600px] font-mono text-xs">
              <thead className="border-b border-[var(--line)] text-left text-[10px] uppercase tracking-[0.14em] text-[var(--ink-dim)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">EMAIL</th>
                  <th className="px-4 py-3 font-semibold">JOINED</th>
                  <th className="px-4 py-3 text-right font-semibold">PAGES</th>
                  <th className="px-4 py-3 text-right font-semibold">CLICKS</th>
                  <th className="px-4 py-3 font-semibold">STATUS</th>
                  <th className="px-4 py-3 text-right font-semibold">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className={u.suspended ? "bg-[#FF2A1F]/8" : undefined}>
                    <td className="px-4 py-3 font-semibold text-[#F4F2EE]">{u.email}</td>
                    <td className="px-4 py-3 text-[var(--ink-muted)]">{u.joined}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{u.pages}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{u.clicks}</td>
                    <td className="px-4 py-3">
                      <span className={u.suspended ? "border border-[#FF2A1F] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#FF2A1F]" : "tag"}>
                        {u.suspended ? "SUSPENDED" : "ACTIVE"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <form action={setSuspended.bind(null, u.id, !u.suspended)} className="inline">
                        <button className={`btn btn-sm ${u.suspended ? "btn-secondary" : "btn-danger"}`}>
                          {u.suspended ? "RESTORE" : "SUSPEND"}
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
            <input
              value={pageSearch}
              onChange={(e) => setPageSearch(e.target.value)}
              placeholder="SEARCH SLUG, TITLE, EMAIL, URL…"
              aria-label="Search pages and links"
              className="input max-w-md"
            />
            <div className="flex flex-wrap gap-1.5">
              {(["all", "published", "draft", "removed", "photos"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPageFilter(key)}
                  className={`cursor-pointer border px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition ${
                    pageFilter === key
                      ? "border-[#F4F2EE] bg-[#F4F2EE] text-[#080808]"
                      : "border-[var(--line)] text-[var(--ink-muted)] hover:border-[var(--line-strong)] hover:text-[#F4F2EE]"
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[var(--line)] border border-[var(--line)] bg-[var(--surface)]">
            {filteredPages.map((p) => {
              const pLinks = linksByPage.get(p.id) ?? [];
              const pPhotos = photosByPage.get(p.id) ?? [];
              return (
                <details key={p.id} className="p-4 font-mono text-xs">
                  <summary className="flex cursor-pointer flex-wrap items-center gap-3">
                    <span className="font-bold text-[#FF2A1F]">/{p.path}</span>
                    <span className="font-semibold text-[#F4F2EE]">{p.title}</span>
                    <span className="tag">{p.published ? "LIVE" : "DRAFT"}</span>
                    {p.removed && <span className="border border-[#FF2A1F] px-1.5 py-0.5 text-[10px] font-bold text-[#FF2A1F]">REMOVED</span>}
                    <span className="ml-auto text-[11px] text-[var(--ink-muted)]">
                      {p.email} · {pLinks.length}L · {pPhotos.length}P · {p.clicks}C
                    </span>
                  </summary>

                  <div className="mt-4 flex flex-col gap-3 border-t border-[var(--line)] pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <form action={setRemoved.bind(null, "page", p.id, !p.removed)}>
                        <button className={`btn btn-sm ${p.removed ? "btn-secondary" : "btn-danger"}`}>
                          {p.removed ? "RESTORE PAGE" : "REMOVE PAGE"}
                        </button>
                      </form>
                      {p.published && !p.removed && (
                        <a href={`/${p.path}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
                          OPEN ↗
                        </a>
                      )}
                    </div>

                    {pLinks.map((l) => (
                      <div key={l.id} className="flex flex-wrap items-center gap-3 border border-[var(--line)] bg-[#080808] p-2.5">
                        <PlatformIcon platform={l.platform} size={28} />
                        <div className="min-w-0 flex-1 basis-44">
                          <p className="flex flex-wrap items-center gap-2 font-semibold text-[#F4F2EE]">
                            <span className="truncate">{l.label}</span>
                            {l.section && <span className="tag">{l.section}</span>}
                            {l.removed && <span className="text-[10px] text-[#FF2A1F]">REMOVED</span>}
                          </p>
                          <p className="truncate text-[10px] text-[var(--ink-dim)]">
                            {PLATFORM_LABELS[l.platform as Platform] ?? "Link"} · {l.url} · {l.clicks}
                          </p>
                        </div>
                        <form action={setRemoved.bind(null, "link", l.id, !l.removed)}>
                          <button className="btn btn-secondary btn-sm">{l.removed ? "RESTORE" : "REMOVE"}</button>
                        </form>
                      </div>
                    ))}

                    {pPhotos.length > 0 && (
                      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                        {pPhotos.map((f) => (
                          <li key={f.id} className="flex flex-col gap-1">
                            <a href={f.url} target="_blank" rel="noopener noreferrer">
                              {/* eslint-disable-next-line @next/next/no-img-element -- own storage URL */}
                              <img src={f.url} alt={f.caption ?? "Photo"} loading="lazy" className={`aspect-square w-full border border-[var(--line)] object-cover ${f.removed ? "opacity-35" : ""}`} />
                            </a>
                            <form action={setRemoved.bind(null, "photo", f.id, !f.removed)}>
                              <button className="btn btn-secondary btn-sm w-full">{f.removed ? "RESTORE" : "REMOVE"}</button>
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
        </section>
      )}

      {/* Tab: Moderation Queue */}
      {tab === "moderation" && (
        <section className="flex flex-col gap-6">
          {flags === 0 ? (
            <div className="border border-dashed border-[var(--line)] p-10 text-center font-mono text-xs uppercase text-[var(--ink-dim)]">
              NO ACTIVE MODERATION FLAGS.
            </div>
          ) : (
            <>
              {suspendedUsers.length > 0 && (
                <div className="frame p-5">
                  <h2 className="kicker mb-3 text-[#FF2A1F]">SUSPENDED USERS [{suspendedUsers.length}]</h2>
                  <ul className="divide-y divide-[var(--line)]">
                    {suspendedUsers.map((u) => (
                      <li key={u.id} className="flex items-center justify-between py-2.5 font-mono text-xs">
                        <span className="font-semibold text-[#F4F2EE]">{u.email}</span>
                        <form action={setSuspended.bind(null, u.id, false)}>
                          <button className="btn btn-secondary btn-sm">RESTORE</button>
                        </form>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {removedPages.length > 0 && (
                <div className="frame p-5">
                  <h2 className="kicker mb-3 text-[#FF2A1F]">REMOVED PAGES [{removedPages.length}]</h2>
                  <ul className="divide-y divide-[var(--line)]">
                    {removedPages.map((p) => (
                      <li key={p.id} className="flex items-center justify-between py-2.5 font-mono text-xs">
                        <span><strong className="text-[#F4F2EE]">/{p.path}</strong> · {p.title}</span>
                        <form action={setRemoved.bind(null, "page", p.id, false)}>
                          <button className="btn btn-secondary btn-sm">RESTORE</button>
                        </form>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {removedLinks.length > 0 && (
                <div className="frame p-5">
                  <h2 className="kicker mb-3 text-[#FF2A1F]">REMOVED LINKS [{removedLinks.length}]</h2>
                  <ul className="divide-y divide-[var(--line)]">
                    {removedLinks.map((l) => {
                      const parent = pageById.get(l.page_id);
                      return (
                        <li key={l.id} className="flex flex-wrap items-center gap-3 py-2.5 font-mono text-xs">
                          <PlatformIcon platform={l.platform} size={26} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-[#F4F2EE]">{l.label}</p>
                            <p className="truncate text-[10px] text-[var(--ink-dim)]">
                              {parent ? `/${parent.path} · ` : ""}{l.url}
                            </p>
                          </div>
                          <form action={setRemoved.bind(null, "link", l.id, false)}>
                            <button className="btn btn-secondary btn-sm">RESTORE</button>
                          </form>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {removedPhotos.length > 0 && (
                <div className="frame p-5">
                  <h2 className="kicker mb-3 text-[#FF2A1F]">REMOVED PHOTOS [{removedPhotos.length}]</h2>
                  <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {removedPhotos.map((f) => (
                      <li key={f.id} className="flex flex-col gap-1">
                        {/* eslint-disable-next-line @next/next/no-img-element -- own storage URL */}
                        <img src={f.url} alt={f.caption ?? "Removed"} className="aspect-square w-full border border-[var(--line)] object-cover opacity-40" />
                        <form action={setRemoved.bind(null, "photo", f.id, false)}>
                          <button className="btn btn-secondary btn-sm w-full">RESTORE</button>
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
