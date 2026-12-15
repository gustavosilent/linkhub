import { z } from "zod";
import { defaultLabel, detectPlatform } from "./normalize";
import { findApple, findDeezer, matchKey } from "./providers";
import { getArtist, searchArtists } from "./musicbrainz";
import { mergeLinks } from "./index";
import { verifyLinks } from "./verify";
import { parseMusicUrl, urlKey, type ParsedMusicUrl, type UrlKind } from "./urlkey";
import { findSameArtist, type PlatformArtist } from "./cross";
import type { DiscoveredLink, DiscoveryResult, Platform } from "./types";

export type { UrlKind, ParsedMusicUrl } from "./urlkey";
export { parseMusicUrl, urlKey } from "./urlkey";

const json = async (url: string) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(7000), cache: "no-store", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`lookup failed (${res.status})`);
  return res.json() as Promise<unknown>;
};

interface Resolved { name: string; artist?: string; image?: string }

const spotifySchema = z.object({ title: z.string().min(1) });
const deezerArtist = z.object({ name: z.string().min(1), picture_xl: z.string().optional() });
const deezerAlbum = z.object({ title: z.string().min(1), cover_xl: z.string().optional(), artist: z.object({ name: z.string() }).optional() });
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
      if (p.kind === "artist") {
        const d = deezerArtist.parse(await json(`https://api.deezer.com/artist/${p.id}`));
        return { name: d.name, image: d.picture_xl };
      }
      const d = deezerAlbum.parse(await json(`https://api.deezer.com/album/${p.id}`));
      return { name: d.title, artist: d.artist?.name, image: d.cover_xl };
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
      const candidates = (await searchArtists(resolved.name)).filter((c) => c.mbid && matchKey(c.name) === matchKey(resolved.name)).slice(0, 4);
      for (const c of candidates) {
        const artist = await getArtist(c.mbid as string);
        if (artist.links.some((l) => urlKey(l.url) === key)) {
          found.push(...artist.links);
          mbid = c.mbid as string;
          break;
        }
      }
    } catch {
      /* MusicBrainz is best-effort here; the pasted link alone is still valid */
    }
    // Cross-platform: find the same artist on Deezer / Apple Music (verified by shared album titles when possible).
    const have = new Set(found.map((l) => l.platform));
    const wanted = (["deezer", "apple_music"] as const).filter((pl) => !have.has(pl));
    if (wanted.length) {
      const known = parsed.platform === "deezer" || parsed.platform === "apple_music"
        ? { platform: parsed.platform as PlatformArtist["platform"], id: parsed.id } : undefined;
      found.push(...(await findSameArtist(resolved.name, wanted, known)));
    }
    if (found.some((l) => l.confidence === "suggested")) {
      notice = "Links marked 'suggested' were matched by name only. Tick them only if they really are you.";
    } else if (!mbid && found.length === 1) {
      notice = "No other public profiles were found for this link. Add the rest by hand after creating the page.";
    }
  } else if (resolved.artist) {
    const extras = await Promise.allSettled([findApple(resolved.artist, resolved.name), findDeezer(resolved.artist, resolved.name)]);
    found.push(...extras.flatMap((r) => (r.status === "fulfilled" ? r.value : [])));
  } else {
    notice = "The artist name was not available from this link, so only your link was added.";
  }

  const links = await verifyLinks(mergeLinks(found, expected === "release"));
  return { title: resolved.name, artist: resolved.artist, artworkUrl: null, imageUrl: resolved.image ?? null, links, mbid, notice };
}
