"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createPage } from "@/app/dashboard/actions";
import type { Candidate, DiscoveredLink, DiscoveryResult } from "@/lib/discovery/types";
import { slugify } from "@/lib/slug";

type Kind = "artist" | "release";
type Mode = "name" | "link";
interface Row extends DiscoveredLink { selected: boolean }

const SOURCE_NAME: Record<Candidate["source"], string> = { musicbrainz: "MusicBrainz", deezer: "Deezer", apple_music: "Apple Music" };
const STATUS_TEXT: Record<DiscoveredLink["status"], string> = {
  ok: "reachable", dead: "link appears broken", unknown: "could not verify", unchecked: "not checked",
};

export function DiscoveryFlow({ type, parentId, parentTitle }: { type: Kind; parentId: string | null; parentTitle: string | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(parentTitle && type === "release" ? parentTitle + " " : "");
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [picked, setPicked] = useState<Candidate | null>(null);
  const [mode, setMode] = useState<Mode>("name");
  const [pastedUrl, setPastedUrl] = useState("");
  const [mbid, setMbid] = useState<string | null>(null);
  const [result, setResult] = useState<DiscoveryResult | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState<null | "search" | "links">(null);
  const [error, setError] = useState<string | null>(null);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setBusy("search"); setCandidates(null); setPicked(null); setResult(null); setMbid(null);
    try {
      const res = await fetch(`/api/discover/search?type=${type}&q=${encodeURIComponent(query)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Search failed");
      setCandidates(json.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally { setBusy(null); }
  }

  async function choose(c: Candidate) {
    setError(null); setBusy("links"); setPicked(c);
    try {
      const res = c.url
        ? await fetch("/api/discover/from-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, url: c.url }) })
        : await fetch("/api/discover/links", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, mbid: c.mbid }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not fetch links");
      const r = json as DiscoveryResult;
      setMbid(c.mbid ?? (json as { mbid?: string | null }).mbid ?? null);
      setResult(r);
      setRows(r.links.map((l) => ({ ...l, selected: l.status !== "dead" && l.confidence !== "suggested" })));
      setTitle(r.title);
      setSlug(slugify(r.title));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not fetch links");
      setPicked(null);
    } finally { setBusy(null); }
  }

  function show(r: DiscoveryResult, id: string | null) {
    setMbid(id);
    setResult(r);
    setRows(r.links.map((l) => ({ ...l, selected: l.status !== "dead" && l.confidence !== "suggested" })));
    setTitle(r.title);
    setSlug(slugify(r.title));
  }

  async function fromLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setBusy("links"); setCandidates(null); setPicked(null); setResult(null);
    try {
      const res = await fetch("/api/discover/from-url", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, url: pastedUrl }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not read that link");
      show(json as DiscoveryResult & { mbid: string | null }, (json as { mbid: string | null }).mbid);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that link");
    } finally { setBusy(null); }
  }

  function startBlank() {
    setError(null); setCandidates(null); setPicked(null);
    show({ title: query.trim().slice(0, 120), artworkUrl: null, links: [] }, null);
  }

  function save() {
    if (!result) return;
    setError(null);
    startTransition(async () => {
      const res = await createPage({
        parentId, mbid, title, slug, artworkUrl: result.artworkUrl, imageUrl: result.imageUrl ?? null,
        links: rows.filter((r) => r.selected).map(({ label, url, platform }) => ({
          label, url, platform, source: "discovered" as const,
        })),
      });
      if (res.ok) router.push(`/dashboard/pages/${res.id}`);
      else setError(res.error);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label="How to find your music" className="flex gap-2 text-sm">
        {([["name", "Search by name"], ["link", "Paste a link"]] as const).map(([m, label]) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setError(null); setResult(null); setCandidates(null); }}
            className={`rounded-full border px-3 py-1 ${mode === m ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black" : "border-zinc-300 dark:border-zinc-700"}`}>
            {label}
          </button>
        ))}
      </div>

      {mode === "name" ? (
        <form onSubmit={search} className="flex gap-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)} minLength={2} maxLength={100} required
            placeholder={type === "artist" ? "Artist or band name" : "Album or single title (add the artist for better results)"}
            aria-label="Search" className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900" />
          <button disabled={busy !== null} className="rounded-lg bg-black px-4 py-2 font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black">
            {busy === "search" ? "Searching…" : "Search"}
          </button>
        </form>
      ) : (
        <form onSubmit={fromLink} className="flex flex-col gap-2">
          <div className="flex gap-2">
            <input value={pastedUrl} onChange={(e) => setPastedUrl(e.target.value)} required maxLength={500} type="url" inputMode="url"
              placeholder={type === "artist" ? "https://open.spotify.com/artist/…  or Deezer / Apple Music / SoundCloud" : "https://open.spotify.com/album/…  or Deezer / Apple Music / SoundCloud"}
              aria-label="Public link" className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900" />
            <button disabled={busy !== null} className="rounded-lg bg-black px-4 py-2 font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black">
              {busy === "links" ? "Reading…" : "Find"}
            </button>
          </div>
          <p className="text-xs text-zinc-500">
            Paste your public {type === "artist" ? "artist profile" : "album or single"} link. We read the name from the platform and look for your other profiles.
          </p>
        </form>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {candidates && candidates.length > 0 && !result && (
        <p className="text-xs text-zinc-500">Not you? Use <button type="button" className="underline" onClick={() => setMode("link")}>Paste a link</button> or <button type="button" className="underline" onClick={startBlank}>start from scratch</button>.</p>
      )}

      {candidates && !result && (
        candidates.length === 0 ? <p className="text-sm text-zinc-500">No matches. Small or new artists are often missing from public databases. Try the <button type="button" className="underline" onClick={() => setMode("link")}>Paste a link</button> tab, or <button type="button" className="underline" onClick={startBlank}>start from scratch</button>.</p> : (
          <ul className="flex flex-col gap-2">
            {candidates.map((c) => (
              <li key={c.key}>
                <button onClick={() => choose(c)} disabled={busy !== null}
                  className="w-full rounded-xl border border-zinc-200 px-4 py-3 text-left hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-800 dark:hover:bg-zinc-900">
                  <span className="font-medium">{c.name}</span>
                  <span className="ml-2 rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">{SOURCE_NAME[c.source]}</span>
                  {c.detail && <span className="ml-2 text-sm text-zinc-500">{c.detail}</span>}
                  {busy === "links" && picked?.key === c.key && <span className="ml-2 text-sm">Finding links… this can take up to a minute</span>}
                </button>
              </li>
            ))}
          </ul>
        )
      )}

      {result && (
        <section className="flex flex-col gap-4">
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            Links come from public, community-edited sources and can be wrong. Review each one before publishing.
          </p>
          {result.notice && <p className="rounded-lg bg-zinc-100 p-3 text-sm dark:bg-zinc-900">{result.notice}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-medium">Page title
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="rounded-lg border border-zinc-300 px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900" />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">Address
              <input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} maxLength={40} className="rounded-lg border border-zinc-300 px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900" />
            </label>
          </div>
          {rows.length === 0 ? (
            <p className="text-sm text-zinc-500">No public links found. You can add them by hand after creating the page.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {rows.map((r, i) => (
                <li key={r.url} className="flex items-center gap-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
                  <input type="checkbox" checked={r.selected} aria-label={`Include ${r.label}`}
                    onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, selected: e.target.checked } : x)))} />
                  <div className="min-w-0 flex-1">
                    <input value={r.label} maxLength={80} aria-label="Label"
                      onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                      className="w-full rounded border border-transparent bg-transparent font-medium hover:border-zinc-300 dark:hover:border-zinc-700" />
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-zinc-500 hover:underline">{r.url}</a>
                  </div>
                  <span className={`shrink-0 text-xs ${r.status === "dead" ? "text-red-600" : "text-zinc-500"}`}>
                    {r.confidence === "suggested" ? "suggested: confirm it's you · " : r.confidence === "verified" ? "verified · " : ""}{r.source} · {STATUS_TEXT[r.status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <button onClick={save} disabled={pending || !title.trim() || !slug}
            className="self-start rounded-lg bg-black px-5 py-2.5 font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black">
            {pending ? "Creating…" : "Create page (as draft)"}
          </button>
        </section>
      )}
    </div>
  );
}
