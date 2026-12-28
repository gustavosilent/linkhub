import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { QuotaCountdown } from "@/components/QuotaCountdown";
import { SiteFooter } from "@/components/SiteFooter";
import { SubmitButton } from "@/components/SubmitButton";
import { getSessionUser } from "@/lib/auth";
import { emailCodeLogin } from "@/lib/env";
import { quotaState } from "@/lib/mail-quota";
import { signInWithEmail, verifyEmailCode } from "./actions";

export const metadata = { title: "Sign in" };

async function LoginForm({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  if (await getSessionUser()) redirect("/dashboard");
  const CODE_LOGIN = emailCodeLogin();
  const sent = sp.sent === "1";
  const error =
    sp.reason === "link"
      ? "INVALID OR EXPIRED LINK. REQUEST A NEW ONE."
      : typeof sp.error === "string"
        ? sp.error
        : null;
  const next = typeof sp.next === "string" ? sp.next : "";

  if (sent) {
    return (
      <div className="flex flex-col gap-6">
        <div className="border border-[var(--line-strong)] bg-[var(--surface)] p-6">
          <p className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#F4F2EE]">
            <span className="dot-live" aria-hidden="true" />
            CHECK YOUR INBOX
          </p>
          <p className="mt-3 font-mono text-xs leading-relaxed text-[var(--ink-muted)]">
            {CODE_LOGIN
              ? "Open the link on any device or enter the code below. Works once."
              : "Open the link on any device. Works once. Check spam if missing."}
          </p>
        </div>

        {CODE_LOGIN && (
          <form action={verifyEmailCode} className="flex flex-col gap-4">
            <input type="hidden" name="next" value={next} />
            <label className="label" htmlFor="code">
              ONE-TIME CODE
              <input
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6,10}"
                maxLength={10}
                required
                placeholder="000000"
                className="input text-center text-lg tracking-[0.35em]"
              />
            </label>
            {error && (
              <p role="alert" className="border border-[#FF2A1F] bg-[#FF2A1F]/10 px-3 py-2 font-mono text-xs text-[#FF2A1F]">
                {error}
              </p>
            )}
            <SubmitButton className="btn btn-primary w-full py-3" pendingText="CHECKING…">
              <span className="dot-red" aria-hidden="true" /> ENTER ↗
            </SubmitButton>
          </form>
        )}

        {!CODE_LOGIN && error && (
          <p role="alert" className="border border-[#FF2A1F] bg-[#FF2A1F]/10 px-3 py-2 font-mono text-xs text-[#FF2A1F]">
            {error}
          </p>
        )}

        <Link href="/login" className="btn btn-secondary btn-sm self-start">
          ← USE ANOTHER EMAIL
        </Link>
      </div>
    );
  }

  const quota = await quotaState();
  return (
    <form action={signInWithEmail} className="flex flex-col gap-5">
      {(quota.monthFull || quota.allFull || quota.signupsFull) && (
        <div role="status" className="flex flex-col gap-1 border border-[#FF2A1F] bg-[#FF2A1F]/10 p-4 font-mono text-xs text-[#F4F2EE]">
          <p className="font-bold uppercase tracking-[0.1em] text-[#FF2A1F]">
            {quota.monthFull
              ? "MONTHLY EMAIL LIMIT REACHED"
              : quota.allFull
                ? "DAILY EMAIL LIMIT REACHED"
                : "DAILY SIGNUP LIMIT REACHED"}
          </p>
          {!quota.monthFull && !quota.allFull && <p className="text-[var(--ink-muted)]">Existing accounts can still sign in.</p>}
          <QuotaCountdown resetsAt={quota.resetsAt} />
        </div>
      )}

      <input type="hidden" name="next" value={next} />

      <label className="label" htmlFor="email">
        EMAIL ADDRESS
        <input
          id="email"
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="you@domain.com"
          className="input py-3"
        />
      </label>

      {error && (
        <p role="alert" className="border border-[#FF2A1F] bg-[#FF2A1F]/10 px-3 py-2 font-mono text-xs text-[#FF2A1F]">
          {error}
        </p>
      )}

      <SubmitButton className="btn btn-primary w-full py-3.5" pendingText="SENDING…">
        <span className="dot-red" aria-hidden="true" />
        <span>SEND LINK</span>
        <span aria-hidden="true">→</span>
      </SubmitButton>
    </form>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#080808] text-[#F4F2EE]">
      <header className="flex h-12 w-full items-center justify-between border-b border-[var(--line)] px-5 sm:px-8">
        <Logo context="SIGN IN" />
        <Link href="/" className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)] transition hover:text-[#F4F2EE]">
          ← HOME
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-5 py-14">
        <div className="flex flex-col gap-3">
          <p className="kicker">
            <span className="text-[#FF2A1F]">01</span> / PASSWORDLESS ACCESS
          </p>
          <h1 className="poster text-5xl sm:text-6xl">
            SIGN IN<span className="text-[#FF2A1F]">.</span>
          </h1>
          <p className="font-mono text-xs leading-relaxed text-[var(--ink-muted)]">
            Existing hub loads right away. First time? Claim your URL next.
          </p>
        </div>

        <Suspense fallback={<div className="h-32 border border-[var(--line)] bg-[var(--surface)]" aria-busy="true" />}>
          <LoginForm searchParams={searchParams} />
        </Suspense>

        <p className="border-t border-[var(--line)] pt-4 font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--ink-dim)]">
          BY SIGNING IN YOU ACCEPT{" "}
          <Link href="/privacy" className="text-[var(--ink-muted)] underline hover:text-[#F4F2EE]">
            PRIVACY &amp; RULES
          </Link>
          .
        </p>
      </main>

      <SiteFooter />
    </div>
  );
}
