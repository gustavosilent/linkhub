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

  const safeUrl = esc(url);
  const codeBlock = code
    ? `<tr><td style="padding:18px 0 0 0;">
        <div style="background:#f3efe8;border:1px solid #e5ddd2;border-radius:14px;padding:16px;text-align:center;">
          <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#665e55;">Or enter this one-time code</p>
          <p style="margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:8px;color:#171412;">${esc(code)}</p>
        </div>
      </td></tr>`
    : "";

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign in to LinkHub</title></head>
<body style="margin:0;padding:0;background:#faf8f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171412;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#faf8f5;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:500px;background:#ffffff;border:1px solid #e5ddd2;border-radius:20px;padding:32px;">
          <tr>
            <td style="padding-bottom:20px;">
              <span style="display:inline-block;background:linear-gradient(135deg,#e04f2f,#f59e0b);color:#ffffff;font-weight:800;font-size:14px;padding:7px 14px;border-radius:999px;letter-spacing:-0.01em;">LinkHub</span>
            </td>
          </tr>
          <tr>
            <td>
              <h1 style="margin:0 0 10px 0;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:#171412;">Open your LinkHub</h1>
              <p style="margin:0 0 18px 0;font-size:15px;line-height:1.55;color:#524a42;">
                Tap the button below on <strong>any device</strong> to sign in securely — no password needed.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 20px 0;">
                <tr>
                  <td style="border-radius:999px;background:#e04f2f;">
                    <a href="${safeUrl}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;">Open my LinkHub &rarr;</a>
                  </td>
                </tr>
              </table>
              <div style="background:#f3efe8;border-radius:12px;padding:12px 14px;margin-bottom:14px;">
                <p style="margin:0;font-size:13px;line-height:1.5;color:#524a42;">
                  <strong>Already have a LinkHub?</strong> Your profile loads automatically.<br>
                  <strong>New here?</strong> You&rsquo;ll claim your LinkHub address in seconds.
                </p>
              </div>
            </td>
          </tr>
          ${codeBlock}
          <tr>
            <td style="padding-top:20px;border-top:1px solid #e5ddd2;font-size:12px;line-height:1.5;color:#665e55;">
              <p style="margin:0 0 8px 0;">Button not working? Copy and open this link:<br>
                <a href="${safeUrl}" style="color:#c63e20;word-break:break-all;">${safeUrl}</a>
              </p>
              <p style="margin:0;">This link works once and expires shortly. If you didn&rsquo;t ask for it, you can safely ignore this email.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    "Open your LinkHub",
    "",
    `Sign in link: ${url}`,
    code ? `Or enter this one-time code: ${code}` : "",
    "",
    "Already have a LinkHub? Your profile loads automatically.",
    "New here? You'll claim your LinkHub address in seconds.",
    "",
    "This link works once and expires shortly. If you didn't request this, you can safely ignore this email.",
  ]
    .filter(Boolean)
    .join("\n");

  const { error } = await new Resend(required("RESEND_API_KEY")).emails.send({
    from: required("EMAIL_FROM"),
    to,
    subject: code ? "Your LinkHub sign-in link and code" : "Your LinkHub sign-in link",
    html,
    text,
  });
  if (error?.name === "daily_quota_exceeded") {
    await markDayFull();
    throw new MailQuotaError("daily");
  }
  if (error?.name === "monthly_quota_exceeded") throw new MailQuotaError("monthly");
  if (error) throw new Error(`email send failed: ${error.name}`);
}
