import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";

export default function Home() {
  return (
    <>
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-6 py-24">
      <h1 className="text-4xl font-semibold tracking-tight">One link for everything you make.</h1>
      <p className="text-lg text-zinc-600 dark:text-zinc-400">
        Search your artist or album, and LinkHub finds your public streaming and social links for you.
        Review them, publish a page, and see which links get clicked.
      </p>
      <div>
        <Link href="/login" className="inline-block rounded-lg bg-black px-5 py-2.5 font-medium text-white dark:bg-white dark:text-black">
          Get started
        </Link>
      </div>
    </main>
    <SiteFooter />
    </>
  );
}
