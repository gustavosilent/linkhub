import { z } from "zod";
import { matchKey } from "./providers";
import type { Candidate, DiscoveredLink } from "./types";

const get = async (url: string) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(7000), cache: "no-store", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`lookup failed (${res.status})`);
  return res.json() as Promise<unknown>;
};

/** Album identity for cross-platform comparison: "Title - Single" / "Title - EP" / "(Deluxe)" compare equal to "Title". */
export function albumKey(title: string): string {
  return matchKey(title.replace(/\s+-\s+(single|ep)$/i, "").replace(/\s*[([](deluxe|expanded|remaster(ed)?|special)[^)\]]*[)\]]/gi, ""));
}

export function overlap(a: string[], b: string[]): number {
  const set = new Set(a.map(albumKey).filter(Boolean));
  return new Set(b.map(albumKey).filter((k) => set.has(k))).size;
}

export interface PlatformArtist { platform: "deezer" | "apple_music"; id: string; name: string; url: string; fans?: number }

const deezerArtists = z.object({ data: z.array(z.object({ id: z.number(), name: z.string(), nb_fan: z.number().optional() })) });
const itunesArtists = z.object({ results: z.array(z.object({ artistId: z.number().optional(), artistName: z.string().optional() })) });

export async function searchDeezerArtists(q: string, limit = 8): Promise<PlatformArtist[]> {
  const d = deezerArtists.parse(await get(`https://api.deezer.com/search/artist?q=${encodeURIComponent(q)}&limit=${limit}`));
  return d.data.map((a) => ({ platform: "deezer" as const, id: String(a.id), name: a.name, fans: a.nb_fan, url: `https://www.deezer.com/artist/${a.id}` }));
}

export async function searchItunesArtists(q: string, limit = 8): Promise<PlatformArtist[]> {
  const d = itunesArtists.parse(await get(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=musicArtist&limit=${limit}`));
  return d.results.flatMap((a) =>
    a.artistId && a.artistName
      ? [{ platform: "apple_music" as const, id: String(a.artistId), name: a.artistName, url: `https://music.apple.com/us/artist/${a.artistId}` }]
      : [],
  );
}

const deezerAlbums = z.object({ data: z.array(z.object({ title: z.string() })) });
const itunesAlbums = z.object({ results: z.array(z.object({ wrapperType: z.string().optional(), collectionName: z.string().optional() })) });

export async function deezerAlbumTitles(id: string): Promise<string[]> {
  if (!/^\d{1,15}$/.test(id)) return [];
  return deezerAlbums.parse(await get(`https://api.deezer.com/artist/${id}/albums?limit=100`)).data.map((a) => a.title);
}

export async function itunesAlbumTitles(id: string): Promise<string[]> {
  if (!/^\d{1,15}$/.test(id)) return [];
  const d = itunesAlbums.parse(await get(`https://itunes.apple.com/lookup?id=${id}&entity=album&limit=100`));
  return d.results.filter((r) => r.wrapperType === "collection" && r.collectionName).map((r) => r.collectionName as string);
}

const albumTitles = (a: PlatformArtist) => (a.platform === "deezer" ? deezerAlbumTitles(a.id) : itunesAlbumTitles(a.id));
const search = (platform: PlatformArtist["platform"], name: string) =>
  platform === "deezer" ? searchDeezerArtists(name, 10) : searchItunesArtists(name, 10);
const mkLink = (a: PlatformArtist, confidence: "verified" | "suggested"): DiscoveredLink => ({
  label: a.platform === "deezer" ? "Deezer" : "Apple Music", url: a.url, platform: a.platform, source: a.platform === "deezer" ? "deezer" : "itunes",
  status: "unchecked", confidence,
});

/**
 * Finds the same artist on Deezer / Apple Music.
 * VERIFIED when the two catalogues share at least one album title; SUGGESTED (unselected by default) when we only
 * have a name and exactly one same-named artist exists; nothing when the match is ambiguous.
 */
export async function findSameArtist(
  name: string,
  platforms: Array<PlatformArtist["platform"]>,
  known?: { platform: PlatformArtist["platform"]; id: string },
): Promise<DiscoveredLink[]> {
  let knownAlbums: string[] | null = null;
  if (known) {
    knownAlbums = await albumTitles({ platform: known.platform, id: known.id, name, url: "" }).catch(() => null);
  }
  const out: DiscoveredLink[] = [];
  for (const platform of platforms) {
    try {
      const cands = (await search(platform, name)).filter((c) => matchKey(c.name) === matchKey(name));
      if (cands.length === 0) continue;
      if (knownAlbums && knownAlbums.length > 0) {
        for (const c of cands.slice(0, 4)) {
          const titles = await albumTitles(c).catch(() => []);
          if (overlap(knownAlbums, titles) >= 1) { out.push(mkLink(c, "verified")); break; }
        }
      } else if (cands.length === 1) {
        out.push(mkLink(cands[0], "suggested"));
      }
    } catch {
      /* best effort per platform */
    }
  }
  return out;
}

/** Candidates for the name search UI. */
export async function platformArtistCandidates(q: string): Promise<Candidate[]> {
  const [dz, it] = await Promise.allSettled([searchDeezerArtists(q, 6), searchItunesArtists(q, 6)]);
  const out: Candidate[] = [];
  if (dz.status === "fulfilled") {
    for (const a of dz.value) out.push({ key: `dz:${a.id}`, source: "deezer", url: a.url, name: a.name, detail: a.fans != null ? `${a.fans.toLocaleString("en-US")} fans` : "", score: 0 });
  }
  if (it.status === "fulfilled") {
    for (const a of it.value) out.push({ key: `ap:${a.id}`, source: "apple_music", url: a.url, name: a.name, detail: "", score: 0 });
  }
  return out;
}

const deezerAlbumSearch = z.object({ data: z.array(z.object({ id: z.number(), title: z.string(), artist: z.object({ name: z.string() }) })) });
const itunesAlbumSearch = z.object({ results: z.array(z.object({ collectionId: z.number().optional(), collectionName: z.string().optional(), artistName: z.string().optional(), releaseDate: z.string().optional() })) });

export async function platformReleaseCandidates(q: string): Promise<Candidate[]> {
  const [dz, it] = await Promise.allSettled([
    get(`https://api.deezer.com/search/album?q=${encodeURIComponent(q)}&limit=6`).then((d) => deezerAlbumSearch.parse(d)),
    get(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=album&limit=6`).then((d) => itunesAlbumSearch.parse(d)),
  ]);
  const out: Candidate[] = [];
  if (dz.status === "fulfilled") {
    for (const a of dz.value.data) out.push({ key: `dz:${a.id}`, source: "deezer", url: `https://www.deezer.com/album/${a.id}`, name: a.title, detail: a.artist.name, score: 0 });
  }
  if (it.status === "fulfilled") {
    for (const a of it.value.results) {
      if (!a.collectionId || !a.collectionName) continue;
      out.push({ key: `ap:${a.collectionId}`, source: "apple_music", url: `https://music.apple.com/us/album/${a.collectionId}`, name: a.collectionName, detail: [a.artistName, a.releaseDate?.slice(0, 4)].filter(Boolean).join(" · "), score: 0 });
    }
  }
  return out;
}
