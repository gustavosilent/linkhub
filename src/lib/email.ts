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
    ? `<tr><td style="padding:20px 0 0 0;">
        <div style="border:1px solid rgba(244,242,238,0.28);background:#111111;padding:16px;text-align:center;">
          <p style="margin:0 0 8px 0;font-size:10px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:rgba(244,242,238,0.56);">ONE-TIME CODE</p>
          <p style="margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:28px;font-weight:700;letter-spacing:8px;color:#F4F2EE;">${esc(code)}</p>
        </div>
      </td></tr>`
    : "";

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LINKHUB — SIGN IN</title></head>
<body style="margin:0;padding:0;background:#080808;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;color:#F4F2EE;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#080808;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background:#0D0D0D;border:1px solid rgba(244,242,238,0.2);padding:32px;">
          <tr>
            <td style="padding-bottom:24px;border-bottom:1px solid rgba(244,242,238,0.14);font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;">
              <span style="display:inline-block;width:7px;height:7px;border-radius:999px;background:#FF2A1F;margin-right:8px;vertical-align:middle;"></span>LINKHUB <span style="color:#FF2A1F;">/</span> SIGN IN
            </td>
          </tr>
          <tr>
            <td style="padding:28px 0 24px 0;">
              <h1 style="margin:0 0 12px 0;font-family:-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif;font-size:34px;line-height:0.92;font-weight:900;letter-spacing:-0.04em;text-transform:uppercase;color:#F4F2EE;">OPEN<br>LINKHUB<span style="color:#FF2A1F;">.</span></h1>
              <p style="margin:0 0 24px 0;font-size:12px;line-height:1.6;color:rgba(244,242,238,0.65);">
                Existing hub loads automatically. New here? Claim your URL next.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="background:#F4F2EE;">
                    <a href="${safeUrl}" style="display:inline-block;padding:13px 22px;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#080808;text-decoration:none;"><span style="display:inline-block;width:6px;height:6px;border-radius:999px;background:#FF2A1F;margin-right:8px;vertical-align:middle;"></span>OPEN LINKHUB &nearr;</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          ${codeBlock}
          <tr>
            <td style="padding-top:20px;border-top:1px solid rgba(244,242,238,0.14);font-size:11px;line-height:1.6;color:rgba(244,242,238,0.45);">
              <p style="margin:0 0 8px 0;">LINK:<br><a href="${safeUrl}" style="color:#F4F2EE;word-break:break-all;">${safeUrl}</a></p>
              <p style="margin:0;">Single-use. Expires shortly. Ignore if not requested.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    "LINKHUB / SIGN IN",
    "",
    `Open: ${url}`,
    code ? `Code: ${code}` : "",
    "",
    "Existing hub loads automatically. New here? Claim your URL next.",
    "Single-use. Expires shortly. Ignore if not requested.",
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
