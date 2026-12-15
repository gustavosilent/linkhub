import { z } from "zod";
import { defaultLabel, detectPlatform, normalizeUrl } from "./normalize";
import type { Candidate, DiscoveredLink, Platform } from "./types";

const BASE = "https://musicbrainz.org/ws/2";
const MIN_INTERVAL_MS = 1100; // MusicBrainz allows ~1 request/second per client
const MAX_RETRIES = 3;
const CACHE_TTL_MS = 60 * 60 * 1000;

const MBID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isMbid = (s: string) => MBID_RE.test(s);

const userAgent = () => process.env.MUSICBRAINZ_USER_AGENT?.trim() || "LinkHub/0.1 (set MUSICBRAINZ_USER_AGENT)";

// Per-instance throttle + cache. On serverless this is best effort (each instance throttles itself);
// callers are authenticated and rate limited, which keeps overall volume low.
let chain: Promise<unknown> = Promise.resolve();
let lastRequestAt = 0;
const cache = new Map<string, { at: number; data: unknown }>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const wait = lastRequestAt + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    try {
      return await fn();
    } finally {
      lastRequestAt = Date.now();
    }
  });
  chain = run.catch(() => undefined);
  return run;
}

export class MusicBrainzError extends Error {}

async function mbGet(path: string, params: Record<string, string>): Promise<unknown> {
  const url = new URL(`${BASE}/${path}`);
  url.searchParams.set("fmt", "json");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const key = url.toString();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data;

  for (let attempt = 0; ; attempt++) {
    const res = await throttled(() =>
      fetch(key, {
        headers: { "User-Agent": userAgent(), Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      }),
    );
    if (res.ok) {
      const data: unknown = await res.json();
      if (cache.size > 500) cache.clear();
      cache.set(key, { at: Date.now(), data });
      return data;
    }
    if ((res.status === 503 || res.status === 429) && attempt < MAX_RETRIES) {
      const retryAfter = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 10) * 1000 : 1500 * 2 ** attempt);
      continue;
    }
    if (res.status === 404) throw new MusicBrainzError("Not found on MusicBrainz");
    throw new MusicBrainzError(`MusicBrainz responded ${res.status}`);
  }
}

/** Escapes Lucene query syntax so user input cannot alter the query structure. */
export function escapeLucene(q: string): string {
  return q.replace(/([+\-&|!(){}[\]^"~*?:\\/])/g, "\\$1").trim();
}

const relationsSchema = z
  .array(z.object({ type: z.string(), url: z.object({ resource: z.string() }).optional() }))
  .optional();

export function relationsToLinks(relations: z.infer<typeof relationsSchema>): DiscoveredLink[] {
  const out: DiscoveredLink[] = [];
  for (const r of relations ?? []) {
    const url = r.url ? normalizeUrl(r.url.resource) : null;
    if (!url) continue;
    const platform: Platform = detectPlatform(url, r.type);
    if (platform === "other") continue; // wikidata, allmusic, lyrics sites, … are not useful as fan links
    out.push({ label: defaultLabel(platform, url), url, platform, source: "musicbrainz", status: "unchecked" });
  }
  return out;
}

const artistSearchSchema = z.object({
  artists: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      score: z.number().optional(),
      disambiguation: z.string().optional(),
      country: z.string().optional(),
      type: z.string().optional(),
    }),
  ),
});

export async function searchArtists(query: string): Promise<Candidate[]> {
  const q = escapeLucene(query);
  if (!q) return [];
  const data = artistSearchSchema.parse(await mbGet("artist", { query: q, limit: "8" }));
  return data.artists
    .filter((a) => isMbid(a.id))
    .map((a) => ({
      key: `mb:${a.id}`,
      source: "musicbrainz" as const,
      mbid: a.id,
      name: a.name,
      detail: [a.type, a.country, a.disambiguation].filter(Boolean).join(" · "),
      score: a.score ?? 0,
    }));
}

const rgSearchSchema = z.object({
  "release-groups": z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      score: z.number().optional(),
      "primary-type": z.string().optional(),
      "first-release-date": z.string().optional(),
      "artist-credit": z.array(z.object({ name: z.string() })).optional(),
    }),
  ),
});

export async function searchReleases(query: string): Promise<Candidate[]> {
  const q = escapeLucene(query);
  if (!q) return [];
  const data = rgSearchSchema.parse(await mbGet("release-group", { query: q, limit: "8" }));
  return data["release-groups"]
    .filter((r) => isMbid(r.id))
    .map((r) => ({
      key: `mb:${r.id}`,
      source: "musicbrainz" as const,
      mbid: r.id,
      name: r.title,
      detail: [
        r["artist-credit"]?.map((a) => a.name).join(", "),
        r["primary-type"],
        r["first-release-date"]?.slice(0, 4),
      ].filter(Boolean).join(" · "),
      score: r.score ?? 0,
    }));
}

const artistLookupSchema = z.object({ id: z.string(), name: z.string(), relations: relationsSchema });

export async function getArtist(mbid: string): Promise<{ name: string; links: DiscoveredLink[] }> {
  if (!isMbid(mbid)) throw new MusicBrainzError("Invalid MBID");
  const d = artistLookupSchema.parse(await mbGet(`artist/${mbid}`, { inc: "url-rels" }));
  return { name: d.name, links: relationsToLinks(d.relations) };
}

const rgLookupSchema = z.object({
  id: z.string(),
  title: z.string(),
  "artist-credit": z.array(z.object({ name: z.string() })).optional(),
  relations: relationsSchema,
});
const releaseBrowseSchema = z.object({
  releases: z.array(z.object({ id: z.string(), relations: relationsSchema })),
});

export async function getReleaseGroup(
  mbid: string,
): Promise<{ title: string; artist: string; links: DiscoveredLink[]; coverArtUrl: string }> {
  if (!isMbid(mbid)) throw new MusicBrainzError("Invalid MBID");
  const rg = rgLookupSchema.parse(await mbGet(`release-group/${mbid}`, { inc: "artist-credits+url-rels" }));
  const links = relationsToLinks(rg.relations);
  // Streaming/purchase links usually hang off individual releases, not the release group.
  try {
    const browse = releaseBrowseSchema.parse(
      await mbGet("release", { "release-group": mbid, inc: "url-rels", limit: "25" }),
    );
    for (const rel of browse.releases) links.push(...relationsToLinks(rel.relations));
  } catch (e) {
    if (!(e instanceof MusicBrainzError) && !(e instanceof z.ZodError)) throw e;
  }
  return {
    title: rg.title,
    artist: (rg["artist-credit"] ?? []).map((a) => a.name).join(", "),
    links,
    coverArtUrl: `https://coverartarchive.org/release-group/${mbid}/front-500`,
  };
}
