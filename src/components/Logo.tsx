import Link from "next/link";

export function Logo({ href = "/", badge }: { href?: string; badge?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-[var(--ink)] transition hover:opacity-90"
    >
      <svg aria-hidden="true" viewBox="0 0 36 36" width="30" height="30" className="shrink-0">
        <defs>
          <linearGradient id="lh-mark-grad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E04F2F" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="11" fill="url(#lh-mark-grad)" />
        <circle cx="18" cy="18" r="9.5" fill="none" stroke="#fff" strokeWidth="1.6" strokeOpacity="0.45" />
        <path
          d="M18 18L11.5 11.5M18 18l7.5-5.5M18 18l-1 9.5"
          stroke="#fff"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="18" cy="18" r="4.2" fill="#fff" />
        <circle cx="11.5" cy="11.5" r="2.7" fill="#fff" />
        <circle cx="25.5" cy="12.5" r="2.7" fill="#fff" />
        <circle cx="17" cy="27.5" r="2.7" fill="#fff" />
      </svg>
      <span>LinkHub</span>
      {badge && (
        <span className="rounded-full border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-wider text-[var(--accent-ink)]">
          {badge}
        </span>
      )}
    </Link>
  );
}
