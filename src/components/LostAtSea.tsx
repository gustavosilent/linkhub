import Link from "next/link";

/** The 404 scene: a small paper boat adrift. Pure SVG and CSS (animations in globals.css). */
export function LostAtSea() {
  const wave = "M0 20 Q 50 0 100 20 T 200 20 T 300 20 T 400 20 T 500 20 T 600 20 T 700 20 T 800 20 V 80 H 0 Z";
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 overflow-hidden bg-slate-950 px-6 py-16 text-center text-white">
      <svg viewBox="0 0 400 220" className="w-full max-w-md" role="img" aria-label="A small boat drifting on an empty sea">
        <circle cx="320" cy="45" r="22" fill="#fde68a" />
        <g className="sea-back"><path d={wave} transform="translate(0 130)" fill="#1e3a8a" /></g>
        <g className="boat">
          <path d="M165 135 H245 L228 160 H182 Z" fill="#f8fafc" />
          <path d="M205 70 V132 H160 Z" fill="#fca5a5" />
          <path d="M209 85 V132 H240 Z" fill="#f8fafc" />
          <path d="M205 70 V135" stroke="#94a3b8" strokeWidth="3" />
          <path className="flag" d="M206 70 L224 75 L206 82 Z" fill="#f97316" />
        </g>
        <g className="sea-front"><path d={wave} transform="translate(0 148)" fill="#2563eb" opacity="0.92" /></g>
      </svg>
      <h1 className="text-3xl font-bold">404: lost at sea</h1>
      <p className="max-w-sm text-slate-300">This link drifted away, or someone took it off the map. The captain has no idea where we are either.</p>
      <Link href="/" className="rounded-lg bg-white px-5 py-2.5 font-medium text-black">Row back to shore</Link>
    </main>
  );
}
