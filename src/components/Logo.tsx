import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 font-bold tracking-tight">
      <svg aria-hidden="true" viewBox="0 0 32 32" width="28" height="28">
        <rect width="32" height="32" rx="9" fill="#7c3aed" />
        <path d="M16 16L9 9M16 16l8-6M16 16l-2 9" stroke="#fff" strokeWidth="2" />
        <g fill="#fff"><circle cx="16" cy="16" r="4.5" /><circle cx="9" cy="9" r="2.8" /><circle cx="24" cy="10" r="2.8" /><circle cx="14" cy="25" r="2.8" /></g>
      </svg>
      LinkHub
    </Link>
  );
}
