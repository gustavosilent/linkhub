"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/Icon";

const ITEMS: { href: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { href: "/dashboard", label: "My Hub", icon: "layers", match: (p) => p === "/dashboard" || p.startsWith("/dashboard/pages") },
  { href: "/dashboard/analytics", label: "Analytics", icon: "chart", match: (p) => p.startsWith("/dashboard/analytics") },
  { href: "/dashboard/account", label: "Account", icon: "sliders", match: (p) => p.startsWith("/dashboard/account") },
];

export function DashboardNav() {
  const pathname = usePathname();
  return (
    <div className="flex flex-wrap items-center gap-1">
      {ITEMS.map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition ${
              active
                ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                : "text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            }`}
          >
            <Icon name={item.icon} size={15} />
            <span className="hidden sm:inline">{item.label}</span>
          </Link>
        );
      })}
      <Link href="/dashboard/new" className="btn btn-primary btn-sm ml-1 hidden sm:inline-flex">
        <Icon name="plus" size={14} /> New Hub
      </Link>
    </div>
  );
}
