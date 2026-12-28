import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { QuotaCountdown } from "@/components/QuotaCountdown";
import { SiteFooter } from "@/components/SiteFooter";
import { SubmitButton } from "@/components/SubmitButton";
import { getSessionUser } from "@/lib/auth";
import { emailCodeLogin } from "@/lib/env";
import { quotaState } from "@/lib/mail-quota";
import { signInWithEmail, verifyEmailCode } from "./actions";

export const metadata = { title: "Sign in · LinkHub" };

const JOURNEY = [
  { step: "1", label: "Enter email" },
  { step: "2", label: "Open link" },
  { step: "3", label: "Load or claim hub" },
];

function JourneyStrip({ activeStep }: { activeStep: 1 | 2 }) {
  return (
    <ol aria-label="Sign-in steps" className="grid grid-cols-3 gap-2">
      {JOURNEY.map((item, idx) => {
        const num = idx + 1;
        const done = num < activeStep;
        const active = num === activeStep;
        return (
          <li
            key={item.step}
            className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center text-xs transition ${
              active
                ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                : done
                  ? "border-[var(--teal)]/30 bg-[var(--teal-soft)] text-[var(--teal)]"
                  : "border-[var(--border)] bg-[var(--surface-muted)]/70 text-[var(--ink-muted)]"
            }`}
          >
            <span
              className={`flex size-5 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                active
                  ? "bg-[var(--accent)] text-white"
                  : done
                    ? "bg-[var(--teal)] text-white"
                    : "bg-[var(--surface)] text-[var(--ink-muted)]"
              }`}
            >
              {done ? <Icon name="check" size={11} /> : item.step}
            </span>
            <span className="font-semibold leading-tight">{item.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

async function LoginForm({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  if (await getSessionUser()) redirect("/dashboard");
  const CODE_LOGIN = emailCodeLogin();
  const sent = sp.sent === "1";
  // A failed magic link comes back with reason=link plus a Better Auth error code; show our own wording.
  const error =
    sp.reason === "link"
      ? "That link is invalid or expired. Request a new one."
      : typeof sp.error === "string"
        ? sp.error
        : null;
  const next = typeof sp.next === "string" ? sp.next : "";

  if (sent) {
    return (
      <div className="flex flex-col gap-5">
        <JourneyStrip activeStep={2} />
        <div className="flex flex-col gap-3 rounded-2xl border border-[var(--teal)]/30 bg-[var(--teal-soft)] p-5 text-[var(--ink)]">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--teal)] text-white">
              <Icon name="mailCheck" size={20} />
            </span>
            <div>
              <p className="font-display text-lg font-bold leading-snug">Check your inbox</p>
              <p className="text-xs font-medium text-[var(--teal)]">Subject: Your LinkHub sign-in link</p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-[var(--ink)]/90">
            {CODE_LOGIN
              ? "We emailed you a sign-in link and a one-time code. Open the link on any device, or type the code below — you'll land straight inside your hub."
              : "We emailed you a sign-in link. Open it on this device or your phone — you'll land straight inside your hub (or right in setup if it's your first time)."}
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            It works once and expires soon. Didn&rsquo;t get it? Check spam, then wait a minute before sending another.
          </p>
        </div>

        {CODE_LOGIN && (
          <form action={verifyEmailCode} className="flex flex-col gap-3">
            <input type="hidden" name="next" value={next} />
            <label className="label" htmlFor="code">
              Code from the email
              <input
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6,10}"
                maxLength={10}
                required
                placeholder="000000"
                className="input font-mono text-center text-lg tracking-[0.3em]"
              />
            </label>
            {error && (
              <p role="alert" className="rounded-xl border border-red-300/60 bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]">
                {error}
              </p>
            )}
            <SubmitButton className="btn btn-primary w-full py-3" pendingText="Checking…">
              Sign in with code
            </SubmitButton>
          </form>
        )}

        {!CODE_LOGIN && error && (
          <p role="alert" className="rounded-xl border border-red-300/60 bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]">
            {error}
          </p>
        )}

        <Link href="/login" className="btn btn-ghost btn-sm self-center">
          <Icon name="back" size={14} /> Use a different email or resend
        </Link>
      </div>
    );
  }

  const quota = await quotaState();
  return (
    <div className="flex flex-col gap-5">
      <JourneyStrip activeStep={1} />
      <form action={signInWithEmail} className="flex flex-col gap-4">
        {(quota.monthFull || quota.allFull || quota.signupsFull) && (
          <div
            role="status"
            className="flex flex-col gap-1.5 rounded-xl border border-[var(--amber)]/35 bg-[var(--amber-soft)] p-4 text-sm text-amber-950 dark:text-amber-100"
          >
            <p className="flex items-center gap-2 font-semibold">
              <Icon name="alert" size={16} />
              {quota.monthFull
                ? "This month's sign-in emails are used up."
                : quota.allFull
                  ? "Today's sign-in emails are used up."
                  : "New sign-ups are full for today."}
            </p>
            {!quota.monthFull && !quota.allFull && <p className="text-xs opacity-90">If you already have an account, you can still sign in.</p>}
            <QuotaCountdown resetsAt={quota.resetsAt} />
          </div>
        )}
        <input type="hidden" name="next" value={next} />
        <label className="label" htmlFor="email">
          Email address
          <input
            id="email"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            placeholder="you@domain.com"
            className="input"
          />
        </label>
        {error && (
          <p role="alert" className="rounded-xl border border-red-300/60 bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]">
            {error}
          </p>
        )}
        <SubmitButton className="btn btn-primary w-full py-3" pendingText="Sending sign-in link…">
          <Icon name="mail" size={16} /> Email me a sign-in link
        </SubmitButton>
      </form>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/70 p-3.5 text-xs leading-relaxed text-[var(--ink-muted)]">
        <p className="font-semibold text-[var(--ink)]">What happens after you click the email?</p>
        <p className="mt-0.5">
          Returning users see their LinkHub profile loaded right away. First time here? We&rsquo;ll ask for your hub address, then you can add unlimited links.
        </p>
      </div>
    </div>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="bg-studio-glow flex min-h-dvh flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <Logo />
        <Link href="/" className="btn btn-ghost btn-sm">
          <Icon name="back" size={15} /> Back to home
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-8">
        <div className="card flex flex-col gap-6 p-6 sm:p-8">
          <div className="flex flex-col gap-1.5 text-center">
            <h1 className="heading text-2xl font-extrabold sm:text-3xl">Welcome to LinkHub</h1>
            <p className="muted">No passwords needed. We email you a one-click link.</p>
          </div>
          <Suspense fallback={<div className="h-44 animate-pulse rounded-xl bg-[var(--surface-muted)]" aria-busy="true" />}>
            <LoginForm searchParams={searchParams} />
          </Suspense>
        </div>
        <p className="mt-5 text-center text-xs text-[var(--ink-muted)]">
          By signing in you accept the{" "}
          <Link href="/privacy" className="font-medium underline hover:text-[var(--ink)]">
            privacy and rules page
          </Link>
          .
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
