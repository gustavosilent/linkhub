"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { PlatformIcon } from "@/components/PlatformIcon";
import { matchCategoryByName } from "@/lib/categories";
import { PLATFORM_LABELS, type Platform } from "@/lib/discovery/types";
import type { PublicLink } from "@/lib/public-pages";

export interface PublicLinkGroup {
  name: string | null;
  items: PublicLink[];
}

const platformName = (p: string) => PLATFORM_LABELS[p as Platform] ?? "Link";

/** Progressive category filter + categorized link rows. Keeps plain <a> tags to /r/[id] for click tracking. */
export function PublicLinksBrowser({ groups }: { groups: PublicLinkGroup[] }) {
  const named = groups.filter((g) => g.name !== null);
  const showFilter = named.length >= 2;
  const [selected, setSelected] = useState<string>("__all");

  const visible = selected === "__all" ? groups : groups.filter((g) => g.name === selected);
  const totalCount = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <div className="flex w-full flex-col gap-6">
      {showFilter && (
        <div
          role="tablist"
          aria-label="Filter links by category"
          className="flex w-full flex-wrap items-center justify-center gap-1.5 pb-1"
        >
          <button
            role="tab"
            type="button"
            aria-selected={selected === "__all"}
            onClick={() => setSelected("__all")}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              selected === "__all"
                ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)] shadow-xs"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
            }`}
          >
            All <span className="font-mono opacity-70">{totalCount}</span>
          </button>
          {named.map((g) => {
            const name = g.name!;
            const cat = matchCategoryByName(name);
            const active = selected === name;
            return (
              <button
                key={name}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setSelected(name)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-xs"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                }`}
              >
                <Icon name={cat?.icon ?? "layers"} size={13} />
                <span>{name}</span>
                <span className="font-mono opacity-70">{g.items.length}</span>
              </button>
            );
          })}
        </div>
      )}

      {visible.map((g) => {
        const cat = matchCategoryByName(g.name);
        return (
          <section key={g.name ?? "__ungrouped"} className="flex w-full flex-col gap-3">
            {g.name && (
              <div className="flex items-center justify-center gap-2">
                <span
                  className={`chip px-3 py-1 ${cat ? `${cat.accentBg} ${cat.accentText}` : "bg-[var(--surface-muted)] text-[var(--ink-muted)]"}`}
                >
                  <Icon name={cat?.icon ?? "layers"} size={12} />
                  <span className="uppercase tracking-widest">{g.name}</span>
                </span>
              </div>
            )}
            <ul className="flex flex-col gap-2.5">
              {g.items.map((l) => (
                <li key={l.id}>
                  {/* Plain anchor on purpose: /r/[id] is a click-logging redirect and must not be prefetched. */}
                  <a
                    href={`/r/${l.id}`}
                    rel="noopener noreferrer"
                    className="group card flex w-full items-center gap-3.5 p-2.5 pr-4 text-left transition duration-150 hover:-translate-y-0.5 hover:border-[var(--accent)]/45 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    <PlatformIcon platform={l.platform} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-[var(--ink)]">{l.label}</span>
                      <span className="block truncate text-xs text-[var(--ink-muted)]">{platformName(l.platform)}</span>
                    </span>
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-muted)] text-[var(--ink-muted)] transition group-hover:bg-[var(--accent-soft)] group-hover:text-[var(--accent)]">
                      <Icon name="arrowUpRight" size={16} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
