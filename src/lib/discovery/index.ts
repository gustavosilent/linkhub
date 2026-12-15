import { dedupeByUrl } from "./normalize";
import { findApple, findDeezer, findOdesli } from "./providers";
import { getArtist, getReleaseGroup } from "./musicbrainz";
import { verifyLinks } from "./verify";
import type { DiscoveredLink, DiscoveryResult, Platform } from "./types";

export { searchArtists, searchReleases, isMbid, MusicBrainzError } from "./musicbrainz";

const SOURCE_RANK: Record<DiscoveredLink["source"], number> = { link: 0, musicbrainz: 1, odesli: 2, itunes: 3, deezer: 4 };
// A release has exactly one canonical link per streaming store; artists may have several profiles.
const ONE_PER_PLATFORM = new Set<Platform>(["spotify", "apple_music", "deezer", "tidal", "amazon_music", "youtube_music"]);

export function mergeLinks(links: DiscoveredLink[], onePerPlatform: boolean): DiscoveredLink[] {
  const sorted = [...links].sort((a, b) => SOURCE_RANK[a.source] - SOURCE_RANK[b.source]);
  const deduped = dedupeByUrl(sorted);
  if (!onePerPlatform) return deduped;
  const seen = new Set<Platform>();
  return deduped.filter((l) => {
    if (!ONE_PER_PLATFORM.has(l.platform)) return true;
    if (seen.has(l.platform)) return false;
    seen.add(l.platform);
    return true;
  });
}

export async function discoverArtist(mbid: string): Promise<DiscoveryResult> {
  const artist = await getArtist(mbid);
  const links = await verifyLinks(mergeLinks(artist.links, false));
  return { title: artist.name, artworkUrl: null, links };
}

export async function discoverRelease(mbid: string): Promise<DiscoveryResult> {
  const rg = await getReleaseGroup(mbid);
  const extras = await Promise.allSettled([
    findApple(rg.artist, rg.title),
    findDeezer(rg.artist, rg.title),
  ]);
  const found = [...rg.links, ...extras.flatMap((r) => (r.status === "fulfilled" ? r.value : []))];

  const seed = found.find((l) => ["spotify", "apple_music", "deezer", "tidal"].includes(l.platform));
  if (seed) {
    const viaOdesli = await findOdesli(seed.url).catch(() => []);
    found.push(...viaOdesli);
  }
  const links = await verifyLinks(mergeLinks(found, true));
  return { title: rg.title, artist: rg.artist, artworkUrl: rg.coverArtUrl, links };
}
