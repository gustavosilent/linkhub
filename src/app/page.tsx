import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { PlatformIcon } from "@/components/PlatformIcon";
import { SiteFooter } from "@/components/SiteFooter";
import { LINK_CATEGORIES } from "@/lib/categories";

const STEPS = [
  {
    num: "01",
    icon: "mail" as IconName,
    title: "Sign in with your email",
    text: "Enter your address and tap the secure link we email you. No password to remember.",
  },
  {
    num: "02",
    icon: "globe" as IconName,
    title: "Load or claim your LinkHub",
    text: "Returning? Your hub loads immediately. First time? Claim your unique LinkHub address in seconds.",
  },
  {
    num: "03",
    icon: "layers" as IconName,
    title: "Add links by category",
    text: "Paste music, social profiles, projects, shops, or photos — we auto-detect the platform and group them cleanly.",
  },
];

const FEATURES: { icon: IconName; title: string; text: string; tone: string }[] = [
  {
    icon: "link",
    title: "Any link, instant icons",
    text: "50+ recognized platforms including Spotify, GitHub, Figma, Instagram, Bandcamp, Gumroad, and any custom URL.",
    tone: "bg-[var(--accent-soft)] text-[var(--accent-ink)]",
  },
  {
    icon: "layers",
    title: "Smart categories",
    text: "Organize into Projects, Music, Social, Community, Shop, or custom sections with visitor-friendly filtering.",
    tone: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  },
  {
    icon: "photo",
    title: "Built-in photo gallery",
    text: "Upload up to 24 images directly to your hub with captions and clean grid presentation.",
    tone: "bg-amber-500/14 text-amber-800 dark:text-amber-300",
  },
  {
    icon: "chart",
    title: "Private click analytics",
    text: "Understand which links perform best by day, device, and country — zero cookies and zero IP tracking.",
    tone: "bg-[var(--teal-soft)] text-[var(--teal)]",
  },
];

export default function Home() {
  return (
    <div className="bg-studio-glow flex min-h-dvh flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <Logo />
        <nav className="hidden items-center gap-6 text-sm font-medium text-[var(--ink-muted)] md:flex">
          <a href="#how-it-works" className="transition hover:text-[var(--ink)]">How it works</a>
          <a href="#categories" className="transition hover:text-[var(--ink)]">Categories</a>
          <a href="#features" className="transition hover:text-[var(--ink)]">Features</a>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className="btn btn-ghost btn-sm">Sign in</Link>
          <Link href="/login" className="btn btn-primary btn-sm">
            Create hub <Icon name="arrow" size={14} />
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-20 px-5 py-8 sm:px-8 sm:py-12">
        {/* Hero */}
        <section className="grid items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="flex flex-col items-start gap-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3.5 py-1 text-xs font-bold tracking-wide text-[var(--accent-ink)]">
              <Icon name="sparkles" size={13} />
              Passwordless · Built for creators, builders &amp; artists
            </span>
            <h1 className="heading text-balance text-4xl font-extrabold leading-[1.06] sm:text-5xl lg:text-6xl">
              Every link you build, share, and make —{" "}
              <span className="text-[var(--accent)]">one address.</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              Sign in with one email link. Your existing hub loads automatically — or claim a new address for your projects, music, socials, communities, and photos in under a minute.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/login" className="btn btn-primary px-6 py-3.5 text-base">
                Claim your LinkHub <Icon name="arrow" size={18} />
              </Link>
              <a href="#how-it-works" className="btn btn-secondary px-5 py-3.5 text-base">
                See how it works
              </a>
            </div>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1"><Icon name="check" size={13} className="text-[var(--teal)]" /> No passwords</span>
              <span className="inline-flex items-center gap-1"><Icon name="check" size={13} className="text-[var(--teal)]" /> Unlimited links</span>
              <span className="inline-flex items-center gap-1"><Icon name="check" size={13} className="text-[var(--teal)]" /> Zero tracking cookies</span>
            </p>
          </div>

          {/* Realistic Live Hub Mockup */}
          <div aria-hidden="true" className="relative mx-auto w-full max-w-sm">
            <div className="card overflow-hidden shadow-xl shadow-black/8">
              <div className="h-24 bg-gradient-to-br from-[#2b1d17] via-[#c63e20] to-[#f59e0b]" />
              <div className="-mt-9 flex flex-col items-center gap-3 px-5 pb-5">
                <div className="flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e04f2f] to-[#f59e0b] font-display text-2xl font-extrabold text-white shadow-md ring-4 ring-[var(--surface)]">
                  A
                </div>
                <div className="text-center">
                  <p className="font-display text-lg font-extrabold">Alex Rivera</p>
                  <p className="font-mono text-[11px] text-[var(--ink-muted)]">/alex-rivera</p>
                </div>

                {/* Featured card */}
                <div className="flex w-full items-center gap-3 rounded-xl bg-gradient-to-r from-[#171412] to-[#a32f16] p-2.5 pr-3 text-white">
                  <PlatformIcon platform="website" size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-amber-300">Featured</p>
                    <p className="truncate text-sm font-bold">SynthPad Web App</p>
                  </div>
                  <Icon name="arrowUpRight" size={15} className="text-white/80" />
                </div>

                {/* Category chips */}
                <div className="flex w-full gap-1.5 overflow-hidden">
                  <span className="rounded-full bg-[var(--ink)] px-2.5 py-1 text-[10px] font-bold text-[var(--bg)]">All 6</span>
                  <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[10px] font-semibold text-[var(--ink-muted)]">Projects</span>
                  <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[10px] font-semibold text-[var(--ink-muted)]">Music</span>
                  <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[10px] font-semibold text-[var(--ink-muted)]">Social</span>
                </div>

                {/* Sample rows */}
                <div className="flex w-full flex-col gap-2">
                  {[
                    ["github", "GitHub Repositories", "Projects"],
                    ["spotify", "Spotify Artist Profile", "Music"],
                    ["instagram", "Instagram", "Social"],
                  ].map(([platform, label, cat]) => (
                    <div
                      key={label}
                      className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2 pr-3 text-left"
                    >
                      <PlatformIcon platform={platform} size={32} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">{label}</p>
                        <p className="text-[10px] text-[var(--ink-muted)]">{cat}</p>
                      </div>
                      <Icon name="arrowUpRight" size={13} className="text-[var(--ink-muted)]" />
                    </div>
                  ))}
                </div>

                {/* Mini photo strip */}
                <div className="grid w-full grid-cols-3 gap-1.5 pt-1">
                  <div className="h-12 rounded-lg bg-gradient-to-br from-amber-200 to-orange-400" />
                  <div className="h-12 rounded-lg bg-gradient-to-br from-teal-300 to-emerald-600" />
                  <div className="h-12 rounded-lg bg-gradient-to-br from-stone-300 to-stone-600" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="flex scroll-mt-10 flex-col gap-6">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-widest text-[var(--accent)]">Clear workflow</span>
            <h2 className="heading text-2xl font-extrabold sm:text-3xl">From email link to live hub in three steps</h2>
          </div>
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.num} className="card flex flex-col gap-3 p-6">
                <div className="flex items-center justify-between">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
                    <Icon name={s.icon} size={20} />
                  </span>
                  <span className="font-mono text-2xl font-bold text-[var(--border-strong)]">{s.num}</span>
                </div>
                <h3 className="heading text-lg font-bold">{s.title}</h3>
                <p className="muted leading-relaxed">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Categories */}
        <section id="categories" className="card flex scroll-mt-10 flex-col gap-6 p-6 sm:p-8">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-widest text-[var(--teal)]">Organized by default</span>
            <h2 className="heading text-2xl font-extrabold sm:text-3xl">Built for every category you share</h2>
            <p className="muted max-w-2xl">
              Paste a link and LinkHub recognizes the platform, picks the right pictogram, and suggests the best category — or create your own custom headings.
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {LINK_CATEGORIES.map((c) => (
              <li key={c.id} className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${c.accentBg} ${c.accentText}`}>
                  <Icon name={c.icon} size={18} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold">{c.name}</p>
                  <p className="text-xs leading-snug text-[var(--ink-muted)]">{c.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Features */}
        <section id="features" className="flex scroll-mt-10 flex-col gap-6">
          <h2 className="heading text-2xl font-extrabold sm:text-3xl">Everything you need, nothing in your way</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <li key={f.title} className="card flex flex-col gap-3 p-5">
                <span className={`flex size-10 items-center justify-center rounded-xl ${f.tone}`}>
                  <Icon name={f.icon} size={20} />
                </span>
                <h3 className="heading text-base font-bold">{f.title}</h3>
                <p className="muted leading-relaxed">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
