const BOT_RE = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|curl|wget|python-requests|go-http|monitor|lighthouse/i;

export type Device = "mobile" | "tablet" | "desktop" | "other";

export function isBot(userAgent: string | null): boolean {
  return !userAgent || BOT_RE.test(userAgent);
}

export function classifyDevice(userAgent: string | null): Device {
  if (!userAgent) return "other";
  if (/ipad|tablet|playbook|silk/i.test(userAgent) || (/android/i.test(userAgent) && !/mobile/i.test(userAgent))) return "tablet";
  if (/mobi|iphone|ipod|android/i.test(userAgent)) return "mobile";
  if (/windows|macintosh|linux|cros/i.test(userAgent)) return "desktop";
  return "other";
}

/** Host only: never store paths or query strings from referrers. */
export function referrerHost(referer: string | null): string | null {
  if (!referer) return null;
  try {
    return new URL(referer).hostname.slice(0, 253) || null;
  } catch {
    return null;
  }
}

export function countryCode(value: string | null): string | null {
  return value && /^[A-Za-z]{2}$/.test(value) ? value.toUpperCase() : null;
}
