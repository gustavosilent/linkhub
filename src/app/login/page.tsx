import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { Suspense } from "react";
import { QuotaCountdown } from "@/components/QuotaCountdown";
import { SiteFooter } from "@/components/SiteFooter";
import { SubmitButton } from "@/components/SubmitButton";
import { getSessionUser } from "@/lib/auth";
import { emailCodeLogin } from "@/lib/env";
import { quotaState } from "@/lib/mail-quota";
import { signInWithEmail, verifyEmailCode } from "./actions";

export const metadata = { title: "Sign in · LinkHub" };

const input = "input";
const primary = "btn btn-primary";

async function LoginForm({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  if (await getSessionUser()) redirect("/dashboard");
  const CODE_LOGIN = emailCodeLogin();
  const sent = sp.sent === "1";
  // A failed magic link comes back with reason=link plus a Better Auth error code; show our own wording.
  const error = sp.reason === "link"
    ? "That link is invalid or expired. Request a new one."
    : typeof sp.error === "string" ? sp.error : null;
  const next = typeof sp.next === "string" ? sp.next : "";

  if (sent) {
    return (
      <div className="flex flex-col gap-5">
        <p className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
          {CODE_LOGIN
            ? "We emailed you a sign-in link and a code. Open the link on any device, or type the code below."
            : "We emailed you a sign-in link. Open it on any device, including your phone. It works once and expires soon. Did not get it? Check spam, then wait a minute before requesting another."}
        </p>
        {CODE_LOGIN && <form action={verifyEmailCode} className="flex flex-col gap-3">
          <input type="hidden" name="next" value={next} />
          <label className="text-sm font-medium" htmlFor="code">Code from the email</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} required className={`${input} tracking-widest`} />
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <SubmitButton className={primary} pendingText="Checking…">Sign in</SubmitButton>
        </form>}
        {!CODE_LOGIN && error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <Link href="/login" className="text-sm text-zinc-500 underline">Use a different email or send a new link</Link>
      </div>
    );
  }
  const quota = await quotaState();
  return (
    <form action={signInWithEmail} className="flex flex-col gap-3">
      {(quota.monthFull || quota.allFull || quota.signupsFull) && (
        <div role="status" className="flex flex-col gap-1 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">{quota.monthFull ? "This month's sign-in emails are used up." : quota.allFull ? "Today's sign-in emails are used up." : "New sign-ups are full for today."}</p>
          {!quota.monthFull && !quota.allFull && <p>If you already have an account, you can still sign in.</p>}
          <QuotaCountdown resetsAt={quota.resetsAt} />
        </div>
      )}
      <input type="hidden" name="next" value={next} />
      <label className="text-sm font-medium" htmlFor="email">Email</label>
      <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" className={input} />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <SubmitButton className={primary} pendingText="Sending…">Email me a link</SubmitButton>
    </form>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <Logo />
      <div>
        <h1 className="text-2xl font-bold">Sign in or sign up</h1>
        <p className="muted">We email you a link. No password needed.</p>
      </div>
      <Suspense fallback={<div className="h-28" aria-busy="true" />}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
      <p className="text-xs text-zinc-500">By signing in you accept the <Link href="/privacy" className="underline">privacy and rules page</Link>.</p>
    </main>
    <SiteFooter />
    </>
  );
}
