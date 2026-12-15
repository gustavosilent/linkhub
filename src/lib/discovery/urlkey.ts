import { normalizeUrl } from "./normalize";

export type UrlKind = "artist" | "release";
export interface ParsedMusicUrl {
  platform: "spotify" | "deezer" | "apple_music" | "soundcloud";
  kind: UrlKind | "unknown";
  id: string; // platform id, or the profile/path slug for SoundCloud
  url: string; // normalized
}

const SPOTIFY_RE = /^\/(?:intl-[a-z-]+\/)?(artist|album)\/([A-Za-z0-9]{10,30})\/?$/;
const DEEZER_RE = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(artist|album)\/(\d{1,15})\/?$/;
const APPLE_RE = /^\/[a-z]{2}\/(artist|album)\/(?:[^/]+\/)?(?:id)?(\d{1,15})\/?$/;
const SOUNDCLOUD_RE = /^\/([A-Za-z0-9_-]{1,60})(?:\/(sets\/[^/]+|[^/]+))?\/?$/;

/** Only recognised public music URLs are accepted; anything else returns null. The pasted URL itself is never fetched. */
export function parseMusicUrl(raw: string): ParsedMusicUrl | null {
  const url = normalizeUrl(raw);
  if (!url) return null;
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, "");
  let m: RegExpMatchArray | null;

  if (host === "open.spotify.com" && (m = u.pathname.match(SPOTIFY_RE))) {
    return { platform: "spotify", kind: m[1] === "artist" ? "artist" : "release", id: m[2], url };
  }
  if (host === "deezer.com" && (m = u.pathname.match(DEEZER_RE))) {
    return { platform: "deezer", kind: m[1] === "artist" ? "artist" : "release", id: m[2], url };
  }
  if ((host === "music.apple.com" || host === "itunes.apple.com") && (m = u.pathname.match(APPLE_RE))) {
    return { platform: "apple_music", kind: m[1] === "artist" ? "artist" : "release", id: m[2], url };
  }
  if (host === "soundcloud.com" && (m = u.pathname.match(SOUNDCLOUD_RE)) && !["discover", "stream", "you", "upload"].includes(m[1])) {
    return { platform: "soundcloud", kind: m[2] ? "release" : "artist", id: m[1].toLowerCase(), url };
  }
  return null;
}

/** Stable identity of a link so different URL spellings of the same page compare equal. */
export function urlKey(raw: string): string | null {
  const p = parseMusicUrl(raw);
  return p ? `${p.platform}:${p.kind === "unknown" ? "" : p.kind}:${p.id}` : null;
}

export const platformKey = urlKey;
