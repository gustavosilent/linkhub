"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";

// Landing page for the emailed sign-in link. The link carries the session in the URL *fragment*, which is
// never sent to servers, and needs nothing stored in the requesting browser, so it works when the mail app
// opens the link in a different browser or on a different device.
export default function AuthComplete() {
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.hash.slice(1));
    window.history.replaceState(null, "", window.location.pathname); // keep tokens out of history
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    const fail = (msg: string) => queueMicrotask(() => setError(msg));
    if (!accessToken || !refreshToken) {
      fail(params.get("error_code") === "otp_expired" ? "That link has expired or was already used." : "That sign-in link is not valid.");
      return;
    }
    createBrowserSupabase().auth.setSession({ access_token: accessToken, refresh_token: refreshToken }).then(({ error: e }) => {
      if (e) fail("Could not sign you in with that link.");
      else window.location.replace("/dashboard");
    });
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 px-6 py-16">
      {error ? (
        <>
          <h1 className="text-2xl font-semibold">Sign-in failed</h1>
          <p role="alert" className="text-sm text-red-600">{error}</p>
          <Link href="/login" className="underline">Request a new link</Link>
        </>
      ) : (
        <p aria-live="polite" className="text-zinc-600 dark:text-zinc-400">Signing you in…</p>
      )}
    </main>
  );
}
