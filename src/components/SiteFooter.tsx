import Link from "next/link";
import { Logo } from "@/components/Logo";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-[var(--border)]/80 bg-[var(--surface)]/50">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-[var(--ink-muted)] sm:px-8">
        <Logo />
        <div className="flex flex-wrap items-center gap-4 font-medium">
          <Link href="/privacy" className="transition hover:text-[var(--ink)] hover:underline">
            Privacy and rules
          </Link>
          <Link href="/login" className="transition hover:text-[var(--ink)] hover:underline">
            Sign in
          </Link>
        </div>
      </div>
    </footer>
  );
}
