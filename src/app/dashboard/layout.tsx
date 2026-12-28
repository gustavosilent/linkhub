import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/login/actions";

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <>
      <header className="border-b border-zinc-200 dark:border-zinc-800">
        <nav className="mx-auto flex max-w-3xl items-center gap-5 px-6 py-3 text-sm">
          <Link href="/dashboard" className="font-semibold">LinkHub</Link>
          <Link href="/dashboard/analytics" className="text-zinc-600 hover:underline dark:text-zinc-400">Analytics</Link>
          <Link href="/dashboard/account" className="text-zinc-600 hover:underline dark:text-zinc-400">Account</Link>
          <form action={signOut} className="ml-auto">
            <button className="text-zinc-600 hover:underline dark:text-zinc-400">Sign out</button>
          </form>
        </nav>
      </header>
      <div className="mx-auto w-full max-w-3xl flex-1 px-6 py-8">
        <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>{children}</Suspense>
      </div>
    </>
  );
}
