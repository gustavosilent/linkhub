import "server-only";
import { Resend } from "resend";
import { required } from "@/lib/env";
import { markDayFull, MailQuotaError, takeMailSlot } from "@/lib/mail-quota";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function sendSignInEmail(to: string, url: string, code: string | null) {
  await takeMailSlot(to); // the only place email leaves the app, so the daily cap cannot be bypassed
  // Local development without Resend: print the link instead. Never in production.
  if (!process.env.RESEND_API_KEY && process.env.NODE_ENV !== "production") {
    console.info(`[dev] sign-in link: ${url}${code ? ` (code ${code})` : ""}`);
    return;
  }
  const html = [
    "<h2>Sign in to LinkHub</h2>",
    "<p>Open this link on <strong>any device</strong> to sign in:</p>",
    `<p><a href="${esc(url)}">Sign in to LinkHub</a></p>`,
    code ? `<p>Or type this code on the sign-in page:</p><p style="font-size:28px;letter-spacing:6px;font-weight:bold">${esc(code)}</p>` : "",
    '<p style="color:#666;font-size:12px">If you did not request this, you can ignore this email. It expires shortly and works once.</p>',
  ].join("\n");
  const { error } = await new Resend(required("RESEND_API_KEY")).emails.send({
    from: required("EMAIL_FROM"),
    to,
    subject: code ? "Your LinkHub sign-in link and code" : "Your LinkHub sign-in link",
    html,
    text: `Sign in to LinkHub: ${url}${code ? `\nOr use this code: ${code}` : ""}`,
  });
  if (error?.name === "daily_quota_exceeded") {
    await markDayFull();
    throw new MailQuotaError("daily");
  }
  if (error?.name === "monthly_quota_exceeded") throw new MailQuotaError("monthly");
  if (error) throw new Error(`email send failed: ${error.name}`);
}
