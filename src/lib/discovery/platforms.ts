import { PLATFORM_LABELS, type Platform } from "./types";

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith("." + domain);
}

// Order matters: a more specific host goes before the domain that contains it.
const HOSTS: [string, Platform][] = [
  ["podcasts.apple.com", "apple_podcasts"],
  ["linkedin.com", "linkedin"], ["github.com", "github"], ["bsky.app", "bluesky"], ["reddit.com", "reddit"],
  ["pinterest.com", "pinterest"], ["twitch.tv", "twitch"], ["vimeo.com", "vimeo"], ["mixcloud.com", "mixcloud"],
  ["chat.whatsapp.com", "whatsapp"], ["wa.me", "whatsapp"], ["whatsapp.com", "whatsapp"], ["t.me", "telegram"],
  ["discord.gg", "discord"], ["discord.com", "discord"], ["meetup.com", "meetup"], ["calendly.com", "calendly"],
  ["photos.google.com", "google_photos"], ["photos.app.goo.gl", "google_photos"], ["flickr.com", "flickr"],
  ["substack.com", "substack"], ["medium.com", "medium"],
  ["ko-fi.com", "kofi"], ["buymeacoffee.com", "buymeacoffee"], ["etsy.com", "etsy"],
  ["gumroad.com", "gumroad"], ["myshopify.com", "shopify"], ["shopify.com", "shopify"],
  ["figma.com", "figma"], ["dribbble.com", "dribbble"], ["behance.net", "behance"],
  ["notion.so", "notion"], ["notion.site", "notion"], ["vercel.app", "vercel"], ["vercel.com", "vercel"],
  ["producthunt.com", "producthunt"],
];

/** Browser-safe hostname-based platform detection. `relType` is a MusicBrainz relation type used as a hint. */
export function detectPlatform(url: string, relType?: string): Platform {
  let host: string;
  try {
    const raw = url.trim();
    const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
    host = new URL(withScheme).hostname.toLowerCase();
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

/** Browser-safe human label for a detected platform or URL hostname. */
export function defaultLabel(platform: Platform, url: string): string {
  if (platform === "website" || platform === "portfolio" || platform === "other") {
    try {
      const raw = url.trim();
      const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
      return new URL(withScheme).hostname.replace(/^www\./, "");
    } catch {
      return PLATFORM_LABELS[platform];
    }
  }
  return PLATFORM_LABELS[platform];
}
