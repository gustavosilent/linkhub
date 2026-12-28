import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Privacy and rules · LinkHub" };

// Keep this page true: update it whenever what we store, or who processes it, changes.
const UPDATED = "28 December 2026";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card flex flex-col gap-2.5 p-5 sm:p-6">
      <h2 className="heading text-lg font-bold">{title}</h2>
      <div className="flex flex-col gap-2 text-sm leading-relaxed text-[var(--ink-muted)]">{children}</div>
    </section>
  );
}

export default function Privacy() {
  const contact = process.env.CONTACT_EMAIL;
  const reach = contact ? (
    <a className="font-semibold text-[var(--accent-ink)] underline" href={`mailto:${contact}`}>
      {contact}
    </a>
  ) : (
    <>the person who shared this site with you</>
  );
  const list = "list-disc space-y-1.5 pl-5";
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-5 py-5 sm:px-6">
        <Logo />
        <Link href="/" className="btn btn-ghost btn-sm">
          <Icon name="back" size={14} /> Home
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-5 pb-12 sm:px-6">
        <div className="py-2">
          <h1 className="heading text-3xl font-extrabold">Privacy and rules</h1>
          <p className="muted mt-1">Last updated {UPDATED}</p>
        </div>

        <Section title="If you have an account">
          <ul className={list}>
            <li>Your email address, used to send sign-in links. There are no passwords.</li>
            <li>What you publish: page names, descriptions, links, pictures and gallery photos. Published pages are public, and are listed for search engines and AI assistants.</li>
            <li>Sign-in sessions, with the IP address and browser they started from. A session lasts up to 30 days.</li>
          </ul>
        </Section>

        <Section title="If you visit a page">
          <ul className={list}>
            <li>When you click a link we record the time, country, device type (such as mobile) and, if your browser sends it, the referring site&apos;s domain.</li>
            <li>The click record holds no IP address, and no tracking or advertising cookies are used.</li>
            <li>To stop abuse, IP addresses are briefly kept in request-limit records, which are cleared after about a day of normal use. Our hosting provider also keeps technical server logs.</li>
          </ul>
        </Section>

        <Section title="Cookies">
          <p>Only the ones needed to sign in: your session, and a short-lived one remembering the address while you wait for the email.</p>
        </Section>

        <Section title="Who processes it">
          <ul className={list}>
            <li>Vercel: hosting and image storage.</li>
            <li>Neon: database, in the United States.</li>
            <li>Resend: sign-in emails.</li>
            <li>MusicBrainz, Apple and Deezer are only used if you choose to find music links automatically: they receive the names and public links you search for, not your email address.</li>
          </ul>
          <p className="font-medium text-[var(--ink)]">We do not sell personal data.</p>
        </Section>

        <Section title="Keeping and deleting">
          <p>
            We keep your data while you have an account. You can delete the account yourself under Dashboard → Account, which removes your pages,
            links, photos and click counts. Copies in backups expire or are deleted later.
          </p>
          <p>To ask what we hold about you, correct it, or have it removed, contact {reach}.</p>
        </Section>

        <Section title="Rules">
          <ul className={list}>
            <li>Only publish pages for yourself, or for people, groups and projects you are allowed to represent.</li>
            <li>No scams, malware, phishing, impersonation, illegal or hateful content, or images you have no right to use.</li>
            <li>We may remove any link or page, or suspend an account, that breaks these rules.</li>
            <li>The service is provided as it is, with no guarantee of availability.</li>
          </ul>
          <p>To report a page or link, contact {reach}.</p>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}
