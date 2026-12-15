"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNext } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { supabaseAnonKey, supabaseUrl } from "@/lib/env";
import { describeSignInError, logSafe } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/server";

const EMAIL_COOKIE = "linkhub_login_email";
const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
const sendSchema = z.object({ email: emailSchema, next: z.string().max(300).optional() });
const codeSchema = z.object({ code: z.string().trim().regex(/^\d{6,10}$/), next: z.string().max(300).optional() });

export async function signInWithEmail(formData: FormData) {
  const parsed = sendSchema.safeParse({ email: formData.get("email"), next: formData.get("next") ?? undefined });
  if (!parsed.success) redirect("/login?error=" + encodeURIComponent("Enter a valid email address"));
  const next = safeNext(parsed.data.next);

  // Implicit flow on purpose: the emailed link then needs nothing stored in THIS browser, so it can be opened
  // on another device or in a different browser (e.g. a phone's mail app). PKCE would break exactly that case.
  const supabase = createPlainClient(supabaseUrl(), supabaseAnonKey(), {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { emailRedirectTo: `${siteUrl()}/auth/complete` },
  });
  if (error) {
    console.error("signInWithOtp failed", logSafe(error));
    redirect("/login?error=" + encodeURIComponent(describeSignInError(error)));
  }

  // Remember the address (httpOnly, 10 min) so the code form can verify without putting the email in the URL.
  (await cookies()).set(EMAIL_COOKIE, parsed.data.email, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/login",
  });
  redirect(`/login?sent=1&next=${encodeURIComponent(next)}`);
}

export async function verifyEmailCode(formData: FormData) {
  const store = await cookies();
  const email = emailSchema.safeParse(store.get(EMAIL_COOKIE)?.value);
  const parsed = codeSchema.safeParse({ code: formData.get("code"), next: formData.get("next") ?? undefined });
  if (!email.success) redirect("/login?error=" + encodeURIComponent("That code expired. Request a new one."));
  const next = safeNext(parsed.success ? parsed.data.next : undefined);
  if (!parsed.success) redirect(`/login?sent=1&next=${encodeURIComponent(next)}&error=` + encodeURIComponent("Enter the numeric code from the email."));

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: email.data, token: parsed.data.code, type: "email" });
  if (error) redirect(`/login?sent=1&next=${encodeURIComponent(next)}&error=` + encodeURIComponent("That code is wrong or expired."));
  store.delete(EMAIL_COOKIE);
  redirect(next);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
