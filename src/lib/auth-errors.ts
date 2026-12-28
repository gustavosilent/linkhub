export interface AuthLikeError { status?: number | string; code?: string; message?: string }

export const GENERIC_SEND_ERROR = "Could not send the email. Try again in a minute.";

export function waitMessage(seconds: number): string {
  if (seconds > 120) return `Too many sign-in attempts. Wait ${Math.ceil(seconds / 60)} minutes and try again.`;
  return seconds >= 2 ? `Please wait ${seconds} seconds before requesting another link.` : "Please wait a few seconds before requesting another link.";
}

/** Log-safe summary: status, code and message only, with any email addresses masked. */
export function logSafe(err: AuthLikeError): string {
  const masked = (err.message ?? "").replace(/[^\s@]+@[^\s@]+/g, "[email]");
  return `status=${err.status ?? "?"} code=${err.code ?? "?"} message=${masked.slice(0, 200)}`;
}
