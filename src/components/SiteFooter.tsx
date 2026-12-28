import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="pb-6 text-center text-xs text-zinc-500">
      <Link href="/privacy" className="underline">Privacy and rules</Link>
    </footer>
  );
}
