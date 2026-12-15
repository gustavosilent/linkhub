import Link from "next/link";
import { Suspense } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { signInWithEmail, verifyEmailCode } from "./actions";

export const metadata = { title: "Sign in · LinkHub" };

// Typing a code needs a custom email template (Supabase paid plan or custom SMTP). Enable once that is set up.
const CODE_LOGIN = process.env.NEXT_PUBLIC_EMAIL_CODE_LOGIN === "1";

const input = "rounded-lg border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
const primary = "rounded-lg bg-black px-4 py-2 font-medium text-white dark:bg-white dark:text-black";

async function LoginForm({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  const sent = sp.sent === "1";
  const error = typeof sp.error === "string" ? sp.error : null;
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
  return (
    <form action={signInWithEmail} className="flex flex-col gap-3">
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
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <Suspense fallback={<div className="h-28" aria-busy="true" />}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
