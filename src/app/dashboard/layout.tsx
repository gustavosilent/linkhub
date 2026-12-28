import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/login/actions";
import { Logo } from "@/components/Logo";

const item = "rounded-full px-2 py-1.5 sm:px-3 text-zinc-600 hover:bg-violet-50 hover:text-violet-700 dark:text-zinc-400 dark:hover:bg-zinc-800";

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <>
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <nav className="mx-auto flex max-w-3xl flex-wrap items-center gap-0.5 px-3 py-3 text-sm font-medium sm:gap-1 sm:px-6">
          <span className="mr-1 sm:mr-3"><Logo href="/dashboard" /></span>
          <Link href="/dashboard" className={item}>My pages</Link>
          <Link href="/dashboard/analytics" className={item}>Clicks</Link>
          <Link href="/dashboard/account" className={item}>Account</Link>
          <form action={signOut} className="ml-auto"><button className={`${item} cursor-pointer`}>Sign out</button></form>
        </nav>
      </header>
      <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <Suspense fallback={<p className="muted">Loading…</p>}>{children}</Suspense>
      </div>
    </>
  );
}
