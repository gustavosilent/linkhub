import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "PRIVACY — LINKHUB" };

const UPDATED = "28 DECEMBER 2026";

function Section({ num, title, children }: { num: string; title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-[var(--line)] py-6">
      <h2 className="mb-3 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#F4F2EE]">
        <span className="text-[#FF2A1F]">{num}</span>
        <span className="mx-1.5 text-[var(--ink-dim)]">/</span>
        {title}
      </h2>
      <div className="flex flex-col gap-2 font-mono text-xs leading-relaxed text-[var(--ink-muted)]">{children}</div>
    </section>
  );
}

export default function Privacy() {
  const contact = process.env.CONTACT_EMAIL;
  const reach = contact ? (
    <a className="text-[#F4F2EE] underline" href={`mailto:${contact}`}>
      {contact}
    </a>
  ) : (
    <>the person who shared this site with you</>
  );
  const list = "list-disc space-y-1.5 pl-5";
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#080808] text-[#F4F2EE]">
      <header className="flex h-12 w-full items-center justify-between border-b border-[var(--line)] px-5 sm:px-8">
        <Logo context="PRIVACY" />
        <Link href="/" className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)] hover:text-[#F4F2EE]">
          ← HOME
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-12 sm:px-8">
        <div className="pb-8">
          <p className="kicker mb-3">
            <span className="text-[#FF2A1F]">00</span> / UPDATED {UPDATED}
          </p>
          <h1 className="poster text-4xl sm:text-6xl">
            PRIVACY &amp; RULES<span className="text-[#FF2A1F]">.</span>
          </h1>
        </div>

        <Section num="01" title="ACCOUNT DATA">
          <ul className={list}>
            <li>Your email address, used to send sign-in links. No passwords.</li>
            <li>What you publish: titles, descriptions, links, pictures, and gallery photos. Published pages are public and indexed.</li>
            <li>Sign-in sessions with IP and browser. Sessions last up to 30 days.</li>
          </ul>
        </Section>

        <Section num="02" title="VISITORS & CLICKS">
          <ul className={list}>
            <li>On link click we record time, country, device class, and referring domain.</li>
            <li>No IP address stored in clicks. No tracking or advertising cookies.</li>
            <li>Short-lived rate-limit records clear after about a day of normal use.</li>
          </ul>
        </Section>

        <Section num="03" title="COOKIES">
          <p>Only essential sign-in cookies: your session, and a short-lived cookie while waiting for your email link.</p>
        </Section>

        <Section num="04" title="PROCESSORS">
          <ul className={list}>
            <li>Vercel: hosting and Blob image storage.</li>
            <li>Neon: Postgres database (US).</li>
            <li>Resend: sign-in emails.</li>
            <li>MusicBrainz, Apple, and Deezer only if you use automatic music import (no email sent).</li>
          </ul>
          <p className="text-[#F4F2EE]">We do not sell personal data.</p>
        </Section>

        <Section num="05" title="DELETION">
          <p>Delete your account anytime under Studio → Account. Removes all hubs, links, photos, and clicks.</p>
          <p>Questions or requests: {reach}.</p>
        </Section>

        <Section num="06" title="RULES">
          <ul className={list}>
            <li>Only publish pages for yourself or projects you are authorized to represent.</li>
            <li>No scams, malware, phishing, impersonation, illegal/hateful content, or unauthorized images.</li>
            <li>Rule-breaking content may be removed and accounts suspended.</li>
          </ul>
          <p>To report a page or link: {reach}.</p>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}
