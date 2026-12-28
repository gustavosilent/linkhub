import { Suspense } from "react";
import { signOut } from "@/app/login/actions";
import { DashboardNav } from "@/components/DashboardNav";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/SiteFooter";

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-md">
        <nav className="mx-auto flex w-full max-w-5xl items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6">
          <Logo href="/dashboard" />
          <div className="ml-1 sm:ml-2">
            <Suspense fallback={<div className="h-8 w-44" />}>
              <DashboardNav />
            </Suspense>
          </div>
          <form action={signOut} className="ml-auto">
            <button className="btn btn-ghost btn-sm" type="submit">
              <Icon name="logOut" size={15} />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </form>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Suspense
          fallback={
            <div className="flex flex-col gap-4" aria-busy="true">
              <div className="h-10 w-56 animate-pulse rounded-xl bg-[var(--surface-muted)]" />
              <div className="h-44 w-full animate-pulse rounded-2xl bg-[var(--surface-muted)]" />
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
