export interface AuthLikeError { status?: number; code?: string; message?: string }

export const GENERIC_SEND_ERROR = "Could not send the email. Try again in a minute.";

/** Maps a Supabase Auth sign-in error to a safe, specific, user-facing message. Never echoes raw internals. */
export function describeSignInError(err: AuthLikeError): string {
  const msg = err.message ?? "";
  const wait = msg.match(/after (\d{1,3}) seconds?/i);
  if (wait) {
    const n = Number(wait[1]);
    return n >= 2 ? `Please wait ${n} seconds before requesting another link.` : "Please wait a few seconds before requesting another link.";
  }
  if (err.code === "over_email_send_rate_limit" || /email rate limit/i.test(msg)) {
    return "Too many sign-in emails were sent recently. Wait a few minutes and try again.";
  }
  if (err.code === "over_request_rate_limit" || err.status === 429) {
    return "Too many attempts. Wait a minute and try again.";
  }
  if (err.code === "email_address_invalid" || err.code === "validation_failed" || /email address .* invalid|unable to validate email/i.test(msg)) {
    return "That email address looks invalid.";
  }
  if (err.code === "email_provider_disabled" || err.code === "signup_disabled") {
    return "Sign-in is temporarily unavailable.";
  }
  return GENERIC_SEND_ERROR;
}

/** Log-safe summary: status, code and message only, with any email addresses masked. */
export function logSafe(err: AuthLikeError): string {
  const masked = (err.message ?? "").replace(/[^\s@]+@[^\s@]+/g, "[email]");
  return `status=${err.status ?? "?"} code=${err.code ?? "?"} message=${masked.slice(0, 200)}`;
}
