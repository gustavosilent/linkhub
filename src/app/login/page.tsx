import { Suspense } from "react";
import { signInWithEmail } from "./actions";

export const metadata = { title: "Sign in · LinkHub" };

async function LoginForm({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  const sent = sp.sent === "1";
  const error = typeof sp.error === "string" ? sp.error : null;
  const next = typeof sp.next === "string" ? sp.next : "";
  if (sent) {
    return (
      <p className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
        Check your inbox for a sign-in link. Open it in this same browser.
      </p>
    );
  }
  return (
    <form action={signInWithEmail} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      <label className="text-sm font-medium" htmlFor="email">Email</label>
      <input id="email" name="email" type="email" required maxLength={254} autoComplete="email"
        className="rounded-lg border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900" />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button className="rounded-lg bg-black px-4 py-2 font-medium text-white dark:bg-white dark:text-black">Email me a link</button>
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
