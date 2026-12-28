import Link from "next/link";
import { Logo } from "@/components/Logo";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-[var(--line)] bg-[#080808]">
      <div className="flex h-12 w-full items-center justify-between gap-4 px-5 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--ink-muted)] sm:px-8">
        <Logo />
        <div className="flex items-center gap-5">
          <Link href="/privacy" className="transition hover:text-[#F4F2EE]">
            PRIVACY &amp; RULES
          </Link>
          <Link href="/login" className="transition hover:text-[#F4F2EE]">
            SIGN IN
          </Link>
        </div>
      </div>
    </footer>
  );
}
