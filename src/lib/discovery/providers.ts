import { z } from "zod";
import { defaultLabel, detectPlatform, normalizeUrl } from "./normalize";
import type { DiscoveredLink, DiscoverySource } from "./types";

/** Lowercase, strip diacritics/punctuation and "feat." noise so only genuine matches compare equal. */
export function matchKey(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s*[([].*?(feat\.?|ft\.?)[^)\]]*[)\]]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const TIMEOUT = () => AbortSignal.timeout(6000);

function mk(url: string | null, source: DiscoverySource): DiscoveredLink[] {
  const n = url ? normalizeUrl(url) : null;
  if (!n) return [];
  const platform = detectPlatform(n);
  return [{ label: defaultLabel(platform, n), url: n, platform, source, status: "unchecked" }];
}

const itunesSchema = z.object({
  results: z.array(z.object({ artistName: z.string(), collectionName: z.string().optional(), collectionViewUrl: z.string().optional() })),
});

/** Keyless iTunes Search API. Accepts only an exact artist + title match. */
export async function findApple(artist: string, title: string): Promise<DiscoveredLink[]> {
  const url = new URL("https://itunes.apple.com/search");
  url.searchParams.set("term", `${artist} ${title}`);
  url.searchParams.set("entity", "album");
  url.searchParams.set("limit", "10");
  const res = await fetch(url, { signal: TIMEOUT(), cache: "no-store" });
  if (!res.ok) return [];
  const data = itunesSchema.parse(await res.json());
  const hit = data.results.find(
    (r) => r.collectionName && matchKey(r.artistName) === matchKey(artist) && matchKey(r.collectionName) === matchKey(title),
  );
  return mk(hit?.collectionViewUrl ?? null, "itunes");
}

const deezerSchema = z.object({
  data: z.array(z.object({ title: z.string(), link: z.string(), artist: z.object({ name: z.string() }) })),
});

/** Keyless Deezer search. Accepts only an exact artist + title match. */
export async function findDeezer(artist: string, title: string): Promise<DiscoveredLink[]> {
  const url = new URL("https://api.deezer.com/search/album");
  const quote = (s: string) => `"${s.replace(/"/g, "")}"`;
  url.searchParams.set("q", `artist:${quote(artist)} album:${quote(title)}`);
  url.searchParams.set("limit", "10");
  const res = await fetch(url, { signal: TIMEOUT(), cache: "no-store" });
  if (!res.ok) return [];
  const data = deezerSchema.parse(await res.json());
  const hit = data.data.find((r) => matchKey(r.artist.name) === matchKey(artist) && matchKey(r.title) === matchKey(title));
  return mk(hit?.link ?? null, "deezer");
}

const odesliSchema = z.object({ linksByPlatform: z.record(z.string(), z.object({ url: z.string() })) });

/**
 * Optional. Odesli's keyless public API was shut down (401 PUBLIC_API_ACCESS_DEPRECATED),
 * so this only runs when ODESLI_API_KEY is set. Response shape follows Odesli's published docs
 * and has NOT been verified against a live keyed account.
 */
export async function findOdesli(knownUrl: string): Promise<DiscoveredLink[]> {
  const key = process.env.ODESLI_API_KEY?.trim();
  if (!key) return [];
  const url = new URL("https://api.song.link/v1-alpha.1/links");
  url.searchParams.set("url", knownUrl);
  url.searchParams.set("key", key);
  const res = await fetch(url, { signal: TIMEOUT(), cache: "no-store" });
  if (!res.ok) return [];
  const data = odesliSchema.parse(await res.json());
  return Object.values(data.linksByPlatform).flatMap((p) => mk(p.url, "odesli"));
}
