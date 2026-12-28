import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { PlatformIcon } from "@/components/PlatformIcon";
import { SiteFooter } from "@/components/SiteFooter";

const SAMPLE = [
  { section: null, links: [["website", "My website"], ["shop", "Shop"]] },
  { section: "Community", links: [["discord", "Join the group"], ["event", "Next meetup"]] },
  { section: "Watch and listen", links: [["youtube", "Videos"], ["spotify", "Music"]] },
];

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "link", title: "Any link", text: "Websites, social profiles, groups, shops, videos, music. If it has an address, it fits." },
  { icon: "layers", title: "Organised", text: "Group links under your own headings and feature the one that matters today." },
  { icon: "photo", title: "Photos", text: "Show a small gallery right on your page." },
  { icon: "chart", title: "Click counts", text: "See which links people use, without cookies or visitor tracking." },
];

export default function Home() {
  return (
    <>
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <Logo />
        <Link href="/login" className="btn btn-secondary">Sign in</Link>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-16 px-6 py-10">
        <div className="grid items-center gap-12 md:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col items-start gap-6">
            <h1 className="text-balance text-4xl font-bold tracking-tight sm:text-5xl">All your links, <span className="text-violet-600">one address.</span></h1>
            <p className="max-w-md text-lg text-zinc-600 dark:text-zinc-400">
              Make a page for yourself, your band, club, project or event, and keep it up to date in one place.
            </p>
            <Link href="/login" className="btn btn-primary px-6 py-3 text-base">Make your page <Icon name="arrow" /></Link>
          </div>
          <div aria-hidden="true" className="card mx-auto flex w-full max-w-xs flex-col gap-3 p-5">
            <div className="mx-auto size-16 rounded-2xl bg-gradient-to-br from-violet-400 to-fuchsia-500" />
            <p className="text-center font-bold">Your page</p>
            {SAMPLE.map((g) => (
              <div key={g.section ?? ""} className="flex flex-col gap-2">
                {g.section && <p className="text-center text-[11px] font-bold uppercase tracking-widest text-zinc-500">{g.section}</p>}
                {g.links.map(([platform, label]) => (
                  <div key={label} className="flex items-center gap-3 rounded-xl border border-zinc-200 p-2 text-sm font-semibold dark:border-zinc-800">
                    <PlatformIcon platform={platform} size={30} />{label}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <li key={f.title} className="card flex flex-col gap-2 p-5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"><Icon name={f.icon} size={20} /></span>
              <h2 className="font-bold">{f.title}</h2>
              <p className="muted">{f.text}</p>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
