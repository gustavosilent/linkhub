import net from "node:net";
import { PLATFORM_LABELS, type Platform } from "./types";
import { platformKey } from "./urlkey";

const MAX_URL_LENGTH = 2048;
const TRACKING_PARAMS = new Set([
  "fbclid", "gclid", "igshid", "igsh", "si", "uo", "ls", "ref", "ref_", "mc_cid", "mc_eid",
]);

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith("." + domain);
}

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

// Order matters: a more specific host goes before the domain that contains it.
const HOSTS: [string, Platform][] = [
  ["linkedin.com", "linkedin"], ["github.com", "github"], ["bsky.app", "bluesky"], ["reddit.com", "reddit"],
  ["pinterest.com", "pinterest"], ["twitch.tv", "twitch"], ["vimeo.com", "vimeo"], ["mixcloud.com", "mixcloud"],
  ["chat.whatsapp.com", "whatsapp"], ["wa.me", "whatsapp"], ["whatsapp.com", "whatsapp"], ["t.me", "telegram"],
  ["discord.gg", "discord"], ["discord.com", "discord"], ["meetup.com", "meetup"], ["photos.google.com", "google_photos"],
  ["photos.app.goo.gl", "google_photos"], ["flickr.com", "flickr"], ["substack.com", "substack"], ["medium.com", "medium"],
  ["ko-fi.com", "kofi"], ["buymeacoffee.com", "buymeacoffee"], ["etsy.com", "etsy"],
];

/** Hostname-based platform detection. `relType` is a MusicBrainz relation type used as a hint. */
export function detectPlatform(url: string, relType?: string): Platform {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return "other";
  }
  if (hostMatches(host, "music.youtube.com")) return "youtube_music";
  if (hostMatches(host, "youtube.com") || hostMatches(host, "youtu.be")) return "youtube";
  if (hostMatches(host, "spotify.com")) return "spotify";
  if (["music.apple.com", "itunes.apple.com", "geo.music.apple.com"].some((d) => hostMatches(host, d))) return "apple_music";
  if (hostMatches(host, "bandcamp.com")) return "bandcamp";
  if (hostMatches(host, "soundcloud.com")) return "soundcloud";
  if (hostMatches(host, "deezer.com")) return "deezer";
  if (hostMatches(host, "tidal.com")) return "tidal";
  if (/^music\.amazon\.[a-z.]+$/.test(host)) return "amazon_music";
  if (hostMatches(host, "beatport.com")) return "beatport";
  if (hostMatches(host, "instagram.com")) return "instagram";
  if (hostMatches(host, "facebook.com") || hostMatches(host, "fb.com")) return "facebook";
  if (hostMatches(host, "tiktok.com")) return "tiktok";
  if (hostMatches(host, "twitter.com") || hostMatches(host, "x.com")) return "x";
  if (hostMatches(host, "threads.net") || hostMatches(host, "threads.com")) return "threads";
  if (hostMatches(host, "patreon.com")) return "patreon";
  if (hostMatches(host, "elasticstage.com")) return "elastic_stage";
  const known = HOSTS.find(([domain]) => hostMatches(host, domain));
  if (known) return known[1];
  if (/(^|\.)eventbrite\.[a-z.]+$/.test(host)) return "eventbrite";
  if (relType === "bandcamp") return "bandcamp"; // custom Bandcamp domains
  if (relType === "official homepage") return "website";
  return "other";
}

export function defaultLabel(platform: Platform, url: string): string {
  if (platform === "website" || platform === "other") {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return PLATFORM_LABELS[platform];
    }
  }
  return PLATFORM_LABELS[platform];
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
