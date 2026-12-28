"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNext } from "@/lib/auth";
import { GENERIC_SEND_ERROR, logSafe, waitMessage, type AuthLikeError } from "@/lib/auth-errors";
import { getAuth } from "@/lib/auth-server";
import { emailCodeLogin } from "@/lib/env";
import { MailQuotaError } from "@/lib/mail-quota";
import { throttle } from "@/lib/throttle";

const EMAIL_COOKIE = "linkhub_login_email";
const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
const sendSchema = z.object({ email: emailSchema, next: z.string().max(300).optional() });
const codeSchema = z.object({ code: z.string().trim().regex(/^\d{6,10}$/), next: z.string().max(300).optional() });

/** Set by Vercel's edge, so visitors cannot spoof it in production. */
const clientIp = async () => ((await headers()).get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim();
const loginError = (msg: string) => "/login?error=" + encodeURIComponent(msg);

export async function signInWithEmail(formData: FormData) {
  const parsed = sendSchema.safeParse({ email: formData.get("email"), next: formData.get("next") ?? undefined });
  if (!parsed.success) redirect(loginError("Enter a valid email address"));
  const { email } = parsed.data;
  const next = safeNext(parsed.data.next);

  // auth.api calls skip Better Auth's HTTP limiter, so limit here to stop inbox flooding.
  const wait =
    (await throttle(`send-ip:${await clientIp()}`, 99, 3600)) ||
    (await throttle(`send-min:${email}`, 1, 60)) ||
    (await throttle(`send-hour:${email}`, 5, 3600));
  if (wait) redirect(loginError(waitMessage(wait)));

  try {
    // The link is verified on our own domain and needs nothing stored in this browser,
    // so it can be opened on another device (e.g. a phone's mail app).
    await getAuth().api.signInMagicLink({
      body: { email, callbackURL: next, errorCallbackURL: "/login?reason=link" },
      headers: await headers(),
    });
  } catch (e) {
    console.error("signInMagicLink failed", logSafe(e as AuthLikeError));
    if (!(e instanceof MailQuotaError)) redirect(loginError(GENERIC_SEND_ERROR));
    redirect(loginError(e.scope === "monthly" ? "This month's email limit is reached, so no email was sent." : "Today's limit is reached, so no email was sent."));
  }

  // Remember the address (httpOnly, 10 min) so the code form can verify without putting the email in the URL.
  (await cookies()).set(EMAIL_COOKIE, email, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/login",
  });
  redirect(`/login?sent=1&next=${encodeURIComponent(next)}`);
}

export async function verifyEmailCode(formData: FormData) {
  if (!emailCodeLogin()) redirect("/login");
  const store = await cookies();
  const email = emailSchema.safeParse(store.get(EMAIL_COOKIE)?.value);
  const parsed = codeSchema.safeParse({ code: formData.get("code"), next: formData.get("next") ?? undefined });
  if (!email.success) redirect(loginError("That code expired. Request a new one."));
  const next = safeNext(parsed.success ? parsed.data.next : undefined);
  const retry = (msg: string) => `/login?sent=1&next=${encodeURIComponent(next)}&error=${encodeURIComponent(msg)}`;
  if (!parsed.success) redirect(retry("Enter the numeric code from the email."));
  const wait = await throttle(`verify-ip:${await clientIp()}`, 20, 600);
  if (wait) redirect(retry(waitMessage(wait)));

  try {
    await getAuth().api.signInEmailOTP({ body: { email: email.data, otp: parsed.data.code }, headers: await headers() });
  } catch {
    redirect(retry("That code is wrong or expired."));
  }
  store.delete(EMAIL_COOKIE);
  redirect(next);
}

export async function signOut() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/");
}
