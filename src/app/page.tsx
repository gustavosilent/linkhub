import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/SiteFooter";
import { siteUrl } from "@/lib/env";

const INDEX = [
  { num: "01", title: "EMAIL LOGIN", text: "Existing hub loads automatically. New users claim a URL." },
  { num: "02", title: "CATEGORIES", text: "Projects, Music, Social, Video, Community, Shop, Custom." },
  { num: "03", title: "CONTACT SHEET", text: "Up to 24 photos per hub." },
  { num: "04", title: "ANALYTICS", text: "Daily clicks by link. Zero cookies." },
];

function AppStructuredData() {
  const data = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "LinkHub",
    applicationCategory: "WebApplication",
    operatingSystem: "Any",
    url: siteUrl(),
    description:
      "Everything you do, one link. Projects, websites, music, social profiles, communities, shops, videos, and photo galleries.",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#080808] text-[#F4F2EE]">
      <AppStructuredData />

      <header className="flex h-12 w-full items-center justify-between border-b border-[var(--line)] px-5 sm:px-8">
        <Logo context="ONE URL" />
        <nav className="flex items-center gap-5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em]">
          <Link href="/privacy" className="hidden text-[var(--ink-muted)] transition hover:text-[#F4F2EE] sm:inline">
            PRIVACY
          </Link>
          <Link href="/login" className="text-[#F4F2EE] transition hover:text-[#FF2A1F]">
            SIGN IN ↗
          </Link>
        </nav>
      </header>

      <main className="flex flex-1 flex-col justify-between">
        <section className="flex flex-1 flex-col justify-center px-5 py-16 sm:px-8 sm:py-20">
          <p className="kicker mb-6">
            <span className="text-[#FF2A1F]">00</span> / YOUR WORK, MUSIC, SOCIALS &amp; MORE
          </p>

          <h1 className="poster text-[clamp(3.1rem,10vw,8.75rem)] leading-[0.84] tracking-[-0.05em]">
            EVERYTHING
            <br />
            YOU DO<span className="text-[#FF2A1F]">.</span>
            <br />
            ONE LINK<span className="text-[#FF2A1F]">.</span>
          </h1>

          <p className="mt-8 max-w-lg font-mono text-sm leading-relaxed text-[var(--ink-muted)]">
            Projects, music, socials, shops, photos. Email login. Zero tracking.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-5">
            <Link href="/login" className="btn btn-primary px-6 py-3.5 text-xs">
              <span className="dot-red" aria-hidden="true" />
              <span>START / SIGN IN</span>
              <span aria-hidden="true">↗</span>
            </Link>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--ink-dim)]">
              PASSWORDLESS · FREE
            </span>
          </div>
        </section>

        <section aria-label="Capabilities" className="grid border-t border-[var(--line)] sm:grid-cols-2 lg:grid-cols-4">
          {INDEX.map((item, i) => (
            <div
              key={item.num}
              className={`flex flex-col gap-2 px-5 py-6 sm:px-8 ${
                i < INDEX.length - 1 ? "border-b border-[var(--line)] lg:border-r lg:border-b-0" : ""
              }`}
            >
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em]">
                <span className="text-[#FF2A1F]">{item.num}</span>
                <span className="mx-1.5 text-[var(--ink-dim)]">/</span>
                <span className="text-[#F4F2EE]">{item.title}</span>
              </p>
              <p className="font-mono text-xs leading-relaxed text-[var(--ink-muted)]">{item.text}</p>
            </div>
          ))}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
