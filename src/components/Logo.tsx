import Link from "next/link";

export function Logo({ href = "/", context }: { href?: string; context?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#F4F2EE] transition hover:text-[#FF2A1F]"
    >
      <span className="dot-red" aria-hidden="true" />
      <span>LINKHUB</span>
      {context && (
        <>
          <span className="text-[#FF2A1F]" aria-hidden="true">/</span>
          <span className="font-medium text-[var(--ink-muted)]">{context}</span>
        </>
      )}
    </Link>
  );
}
