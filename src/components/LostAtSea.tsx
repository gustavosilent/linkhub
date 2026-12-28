import Link from "next/link";

/** The 404 scene: stark Swiss paper boat on black. Pure SVG and CSS (animations in globals.css). */
export function LostAtSea() {
  const wave = "M0 20 Q 50 0 100 20 T 200 20 T 300 20 T 400 20 T 500 20 T 600 20 T 700 20 T 800 20 V 80 H 0 Z";
  return (
    <main className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-6 overflow-hidden bg-[#080808] px-6 py-16 text-center text-[#F4F2EE]">
      <svg viewBox="0 0 400 220" className="w-full max-w-md" role="img" aria-label="A small boat drifting on an empty sea">
        <circle cx="320" cy="48" r="20" fill="#F4F2EE" />
        <g className="sea-back"><path d={wave} transform="translate(0 130)" fill="#1A1A1A" /></g>
        <g className="boat">
          <path d="M165 135 H245 L228 160 H182 Z" fill="#F4F2EE" />
          <path d="M205 70 V132 H160 Z" fill="#FF2A1F" />
          <path d="M209 85 V132 H240 Z" fill="#F4F2EE" />
          <path d="M205 70 V135" stroke="#525252" strokeWidth="2.5" />
          <path className="flag" d="M206 70 L224 75 L206 82 Z" fill="#FF2A1F" />
        </g>
        <g className="sea-front"><path d={wave} transform="translate(0 148)" fill="#111111" stroke="rgba(244,242,238,0.22)" strokeWidth="1" /></g>
      </svg>
      <p className="kicker">
        <span className="text-[#FF2A1F]">404</span> / NOT FOUND
      </p>
      <h1 className="poster text-5xl sm:text-6xl">
        LOST AT SEA<span className="text-[#FF2A1F]">.</span>
      </h1>
      <p className="max-w-sm font-mono text-xs text-[var(--ink-muted)]">
        This link moved, expired, or was removed.
      </p>
      <Link href="/" className="btn btn-primary mt-2">
        ← RETURN HOME
      </Link>
    </main>
  );
}
