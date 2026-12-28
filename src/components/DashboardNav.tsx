"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/dashboard", num: "01", label: "HUBS", match: (p: string) => p === "/dashboard" || p.startsWith("/dashboard/pages") },
  { href: "/dashboard/analytics", num: "02", label: "CLICKS", match: (p: string) => p.startsWith("/dashboard/analytics") },
  { href: "/dashboard/account", num: "03", label: "ACCOUNT", match: (p: string) => p.startsWith("/dashboard/account") },
];

export function DashboardNav() {
  const pathname = usePathname();
  return (
    <div className="flex h-full items-center gap-4 sm:gap-6">
      {ITEMS.map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex h-full items-center gap-1.5 border-b-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] transition ${
              active
                ? "border-[#FF2A1F] text-[#F4F2EE]"
                : "border-transparent text-[var(--ink-muted)] hover:text-[#F4F2EE]"
            }`}
          >
            <span className={active ? "text-[#FF2A1F]" : "text-[var(--ink-dim)]"}>{item.num}</span>
            <span className="hidden sm:inline">{item.label}</span>
          </Link>
        );
      })}
      <Link
        href="/dashboard/new"
        className="hidden border border-[var(--line-strong)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F4F2EE] transition hover:border-[#F4F2EE] hover:bg-[#F4F2EE] hover:text-[#080808] sm:inline-flex"
      >
        + NEW
      </Link>
    </div>
  );
}
