import net from "node:net";
import { detectPlatform, defaultLabel } from "./platforms";
import { platformKey } from "./urlkey";

export { detectPlatform, defaultLabel };

const MAX_URL_LENGTH = 2048;
const TRACKING_PARAMS = new Set([
  "fbclid", "gclid", "igshid", "igsh", "si", "uo", "ls", "ref", "ref_", "mc_cid", "mc_eid",
]);

/**
 * Returns a canonical https URL, or null if the input is not a safe public web URL.
 * Rejects: non-http(s) schemes, credentials, custom ports, IP literals, single-label hosts.
 * Plain http is upgraded to https.
 */
export function normalizeUrl(input: string): string | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH || /[\s\u0000-\u001f]/.test(trimmed)) return null;

  let u: URL;
  try {
    u = new URL(trimmed);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== "443" && u.port !== "80") return null;

  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  const bare = host.replace(/^\[|\]$/g, "");
  if (net.isIP(bare)) return null;
  if (!host.includes(".") || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost")) {
    return null;
  }
  if (!/^[a-z0-9.-]+$/.test(host)) return null; // URL parser already punycodes IDNs

  u.protocol = "https:";
  u.port = "";
  u.hash = "";
  u.hostname = host;
  for (const key of [...u.searchParams.keys()]) {
    if (key.toLowerCase().startsWith("utm_") || TRACKING_PARAMS.has(key.toLowerCase())) {
      u.searchParams.delete(key);
    }
  }
  let out = u.toString();
  if (out.endsWith("?")) out = out.slice(0, -1);
  if (u.pathname === "/" && !u.search) out = out.replace(/\/$/, "");
  return out.length <= MAX_URL_LENGTH ? out : null;
}

/** Identity used to drop duplicates: same platform page in different spellings, or same site with/without "www". */
export function dedupeKey(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    const key = platformKey(url);
    if (key) return key;
    return `${host}${u.pathname.replace(/\/+$/, "").toLowerCase()}${u.search.toLowerCase()}`;
  } catch {
    return url.toLowerCase();
  }
}

export function dedupeByUrl<T extends { url: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const key = dedupeKey(item.url);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}
