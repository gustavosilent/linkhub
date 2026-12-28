import { Suspense } from "react";
import { signOut } from "@/app/login/actions";
import { DashboardNav } from "@/components/DashboardNav";
import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/SiteFooter";

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#080808] text-[#F4F2EE]">
      <header className="sticky top-0 z-20 h-12 border-b border-[var(--line)] bg-[#080808]/95 backdrop-blur-sm">
        <nav className="flex h-full w-full items-center gap-4 px-5 sm:px-8">
          <Logo href="/dashboard" context="STUDIO" />
          <div className="h-full">
            <Suspense fallback={<div className="h-full w-40" />}>
              <DashboardNav />
            </Suspense>
          </div>
          <form action={signOut} className="ml-auto">
            <button
              className="cursor-pointer font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)] transition hover:text-[#FF2A1F]"
              type="submit"
            >
              SIGN OUT
            </button>
          </form>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8 sm:py-12">
        <Suspense
          fallback={
            <div className="flex flex-col gap-4" aria-busy="true">
              <div className="h-10 w-64 border border-[var(--line)] bg-[var(--surface)]" />
              <div className="h-44 w-full border border-[var(--line)] bg-[var(--surface)]" />
            </div>
          }
        >
          {children}
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
