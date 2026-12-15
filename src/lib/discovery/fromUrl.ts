import { z } from "zod";
import { defaultLabel, detectPlatform, normalizeUrl } from "./normalize";
import { findApple, findDeezer, matchKey } from "./providers";
import { getArtist, searchArtists } from "./musicbrainz";
import { mergeLinks } from "./index";
import { verifyLinks } from "./verify";
import type { DiscoveredLink, DiscoveryResult, Platform } from "./types";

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

const json = async (url: string) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(7000), cache: "no-store", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`lookup failed (${res.status})`);
  return res.json() as Promise<unknown>;
};

interface Resolved { name: string; artist?: string }

const spotifySchema = z.object({ title: z.string().min(1) });
const deezerArtist = z.object({ name: z.string().min(1) });
const deezerAlbum = z.object({ title: z.string().min(1), artist: z.object({ name: z.string() }).optional() });
const itunesLookup = z.object({
  results: z.array(z.object({ artistName: z.string().optional(), collectionName: z.string().optional(), wrapperType: z.string().optional() })),
});
const soundcloudSchema = z.object({ title: z.string().min(1), author_name: z.string().optional() });

async function resolveName(p: ParsedMusicUrl): Promise<Resolved> {
  switch (p.platform) {
    case "spotify": {
      const d = spotifySchema.parse(await json(`https://open.spotify.com/oembed?url=${encodeURIComponent(p.url)}`));
      return { name: d.title };
    }
    case "deezer": {
      if (p.kind === "artist") return { name: deezerArtist.parse(await json(`https://api.deezer.com/artist/${p.id}`)).name };
      const d = deezerAlbum.parse(await json(`https://api.deezer.com/album/${p.id}`));
      return { name: d.title, artist: d.artist?.name };
    }
    case "apple_music": {
      const d = itunesLookup.parse(await json(`https://itunes.apple.com/lookup?id=${p.id}`));
      const r = d.results[0];
      if (!r) throw new Error("not found");
      return p.kind === "artist" ? { name: r.artistName ?? "" } : { name: r.collectionName ?? "", artist: r.artistName };
    }
    case "soundcloud": {
      const d = soundcloudSchema.parse(await json(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(p.url)}`));
      // For a profile oEmbed returns the profile name in `title`; for sets/tracks it returns the work title.
      return p.kind === "artist" ? { name: d.title } : { name: d.title, artist: d.author_name };
    }
  }
}

export class FromUrlError extends Error {}

export async function discoverFromUrl(raw: string, expected: UrlKind): Promise<DiscoveryResult & { mbid: string | null }> {
  const parsed = parseMusicUrl(raw);
  if (!parsed) throw new FromUrlError("Paste a link to an artist or album on Spotify, Deezer, Apple Music or SoundCloud.");
  if (parsed.kind !== expected) {
    throw new FromUrlError(expected === "artist" ? "That link is an album or track. Paste your ARTIST profile link here." : "That link is an artist profile. Paste an ALBUM or single link here.");
  }

  let resolved: Resolved;
  try {
    resolved = await resolveName(parsed);
  } catch {
    throw new FromUrlError("Could not read that link. Check that it is public and correct, then try again.");
  }
  if (!resolved.name.trim()) throw new FromUrlError("Could not read a name from that link.");

  const platform: Platform = detectPlatform(parsed.url);
  const pasted: DiscoveredLink = {
    label: defaultLabel(platform, parsed.url), url: parsed.url, platform, source: "link", status: "unchecked",
  };
  const found: DiscoveredLink[] = [pasted];
  let mbid: string | null = null;
  let notice: string | undefined;

  if (expected === "artist") {
    // Trust a MusicBrainz profile ONLY if it already lists the pasted URL, so same-named artists cannot leak in.
    const key = urlKey(parsed.url);
    try {
      const candidates = (await searchArtists(resolved.name)).filter((c) => matchKey(c.name) === matchKey(resolved.name)).slice(0, 4);
      for (const c of candidates) {
        const artist = await getArtist(c.mbid);
        if (artist.links.some((l) => urlKey(l.url) === key)) {
          found.push(...artist.links);
          mbid = c.mbid;
          break;
        }
      }
    } catch {
      /* MusicBrainz is best-effort here; the pasted link alone is still valid */
    }
    if (!mbid) notice = "No other public profiles are linked to this one yet, so only your link was added. Add the rest by hand after creating the page.";
  } else if (resolved.artist) {
    const extras = await Promise.allSettled([findApple(resolved.artist, resolved.name), findDeezer(resolved.artist, resolved.name)]);
    found.push(...extras.flatMap((r) => (r.status === "fulfilled" ? r.value : [])));
  } else {
    notice = "The artist name was not available from this link, so only your link was added.";
  }

  const links = await verifyLinks(mergeLinks(found, expected === "release"));
  return { title: resolved.name, artist: resolved.artist, artworkUrl: null, links, mbid, notice };
}
