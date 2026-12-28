"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { PlatformIcon } from "@/components/PlatformIcon";
import { PLATFORM_LABELS, type Platform } from "@/lib/discovery/types";
import type { PublicLink } from "@/lib/public-pages";

export interface PublicLinkGroup {
  name: string | null;
  items: PublicLink[];
}

const platformName = (p: string) => PLATFORM_LABELS[p as Platform] ?? "Link";

/** Sharp Swiss category filter + flat hairline link index. Plain <a> tags to /r/[id] preserve click tracking. */
export function PublicLinksBrowser({ groups }: { groups: PublicLinkGroup[] }) {
  const named = groups.filter((g) => g.name !== null);
  const showFilter = named.length >= 2;
  const [selected, setSelected] = useState<string>("__all");

  const visible = selected === "__all" ? groups : groups.filter((g) => g.name === selected);
  const totalCount = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <div className="flex w-full flex-col gap-8">
      {showFilter && (
        <div
          role="tablist"
          aria-label="Filter links by category"
          className="flex w-full flex-wrap gap-1.5 border-b border-[var(--line)] pb-4"
        >
          <button
            role="tab"
            type="button"
            aria-selected={selected === "__all"}
            onClick={() => setSelected("__all")}
            className={`cursor-pointer border px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition ${
              selected === "__all"
                ? "border-[#F4F2EE] bg-[#F4F2EE] text-[#080808]"
                : "border-[var(--line)] bg-transparent text-[var(--ink-muted)] hover:border-[var(--line-strong)] hover:text-[#F4F2EE]"
            }`}
          >
            ALL [{totalCount}]
          </button>
          {named.map((g) => {
            const name = g.name!;
            const active = selected === name;
            return (
              <button
                key={name}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setSelected(name)}
                className={`cursor-pointer border px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition ${
                  active
                    ? "border-[#F4F2EE] bg-[#F4F2EE] text-[#080808]"
                    : "border-[var(--line)] bg-transparent text-[var(--ink-muted)] hover:border-[var(--line-strong)] hover:text-[#F4F2EE]"
                }`}
              >
                {name} [{g.items.length}]
              </button>
            );
          })}
        </div>
      )}

      {visible.map((g, gi) => (
        <section key={g.name ?? "__ungrouped"} className="flex w-full flex-col">
          {g.name && (
            <h2 className="mb-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#F4F2EE]">
              <span className="text-[#FF2A1F]">{String(gi + 1).padStart(2, "0")}</span>
              <span className="mx-1.5 text-[var(--ink-dim)]">/</span>
              {g.name}
            </h2>
          )}
          <ul className="border-t border-[var(--line)]">
            {g.items.map((l) => (
              <li key={l.id} className="border-b border-[var(--line)]">
                {/* Plain anchor on purpose: /r/[id] is a click-logging redirect and must not be prefetched. */}
                <a
                  href={`/r/${l.id}`}
                  rel="noopener noreferrer"
                  className="group flex w-full items-center gap-4 py-3 text-left transition hover:bg-[var(--surface-2)] focus-visible:outline-1 focus-visible:outline-[#FF2A1F] sm:px-2"
                >
                  <PlatformIcon platform={l.platform} size={38} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-sm font-semibold text-[#F4F2EE] transition group-hover:text-white">
                      {l.label}
                    </span>
                    <span className="block truncate font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ink-dim)]">
                      {platformName(l.platform)}
                    </span>
                  </span>
                  <Icon
                    name="arrowUpRight"
                    size={16}
                    className="shrink-0 text-[var(--ink-muted)] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#FF2A1F]"
                  />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
