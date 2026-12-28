"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createPage } from "@/app/dashboard/actions";
import { Icon } from "@/components/Icon";
import { PlatformIcon } from "@/components/PlatformIcon";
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
      if (res.ok) router.push(`/dashboard/pages/${res.id}?welcome=1`);
      else setError(res.error);
    });
  }

  return (
    <div className="card flex flex-col gap-6 p-5 sm:p-6">
      <div role="tablist" aria-label="How to find your links" className="inline-flex self-start rounded-full border border-[var(--border)] bg-[var(--surface-muted)] p-1 text-sm">
        {([["name", "Search by name"], ["link", "Paste a link"]] as const).map(([m, label]) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            onClick={() => { setMode(m); setError(null); setResult(null); setCandidates(null); }}
            className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              mode === m ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs" : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "name" ? (
        <form onSubmit={search} className="flex flex-col gap-2 sm:flex-row">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            minLength={2}
            maxLength={100}
            required
            placeholder={type === "artist" ? "Artist or band name" : "Album or single title (add the artist for better results)"}
            aria-label="Search"
            className="input flex-1"
          />
          <button disabled={busy !== null} className="btn btn-primary">
            <Icon name="search" size={15} />
            {busy === "search" ? "Searching…" : "Search"}
          </button>
        </form>
      ) : (
        <form onSubmit={fromLink} className="flex flex-col gap-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={pastedUrl}
              onChange={(e) => setPastedUrl(e.target.value)}
              required
              maxLength={500}
              type="url"
              inputMode="url"
              placeholder={type === "artist" ? "https://open.spotify.com/artist/…" : "https://open.spotify.com/album/…"}
              aria-label="Public link"
              className="input flex-1 font-mono text-xs sm:text-sm"
            />
            <button disabled={busy !== null} className="btn btn-primary">
              {busy === "links" ? "Reading…" : "Find links"}
            </button>
          </div>
          <p className="muted text-xs">
            Paste your public {type === "artist" ? "artist profile" : "album or single"} link from Spotify, Deezer, Apple Music, or SoundCloud.
          </p>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-red-300/60 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger)]">
          {error}
        </p>
      )}

      {candidates && candidates.length > 0 && !result && (
        <p className="muted text-xs">
          Not you? Switch to <button type="button" className="font-semibold underline" onClick={() => setMode("link")}>Paste a link</button> or <button type="button" className="font-semibold underline" onClick={startBlank}>start from scratch</button>.
        </p>
      )}

      {candidates && !result && (
        candidates.length === 0 ? (
          <p className="muted">
            No matches found. Try the <button type="button" className="font-semibold underline" onClick={() => setMode("link")}>Paste a link</button> tab, or <button type="button" className="font-semibold underline" onClick={startBlank}>start from scratch</button>.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {candidates.map((c) => (
              <li key={c.key}>
                <button
                  onClick={() => choose(c)}
                  disabled={busy !== null}
                  className="flex w-full cursor-pointer flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-left transition hover:border-[var(--accent)]/50 hover:bg-[var(--surface-muted)] disabled:opacity-50"
                >
                  <span className="font-semibold">{c.name}</span>
                  <span className="chip bg-[var(--surface-muted)] text-[var(--ink-muted)]">{SOURCE_NAME[c.source]}</span>
                  {c.detail && <span className="text-xs text-[var(--ink-muted)]">{c.detail}</span>}
                  {busy === "links" && picked?.key === c.key && (
                    <span className="ml-auto text-xs font-medium text-[var(--accent-ink)]">Finding links…</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )
      )}

      {result && (
        <section className="flex flex-col gap-4 border-t border-[var(--border)] pt-5">
          <p className="rounded-xl border border-[var(--amber)]/35 bg-[var(--amber-soft)] p-3.5 text-sm text-amber-950 dark:text-amber-100">
            Links come from public, community-edited sources and can occasionally be wrong. Review each one before publishing.
          </p>
          {result.notice && <p className="card-muted p-3 text-sm">{result.notice}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="label">Page title
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="input" />
            </label>
            <label className="label">Address
              <input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} maxLength={40} className="input font-mono" />
            </label>
          </div>
          {rows.length === 0 ? (
            <p className="muted">No public links found. You can add them right after creating the page.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {rows.map((r, i) => (
                <li key={r.url} className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
                  <input
                    type="checkbox"
                    checked={r.selected}
                    aria-label={`Include ${r.label}`}
                    className="size-4 accent-[var(--accent)]"
                    onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, selected: e.target.checked } : x)))}
                  />
                  <PlatformIcon platform={r.platform} size={32} />
                  <div className="min-w-0 flex-1 basis-40">
                    <input
                      value={r.label}
                      maxLength={80}
                      aria-label="Label"
                      onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                      className="w-full rounded border border-transparent bg-transparent text-sm font-semibold hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="block truncate font-mono text-xs text-[var(--ink-muted)] hover:underline">
                      {r.url}
                    </a>
                  </div>
                  <span className={`chip shrink-0 ${r.status === "dead" ? "bg-[var(--danger-soft)] text-[var(--danger)]" : r.confidence === "verified" ? "bg-[var(--teal-soft)] text-[var(--teal)]" : "bg-[var(--surface-muted)] text-[var(--ink-muted)]"}`}>
                    {r.confidence === "suggested" ? "suggested · " : r.confidence === "verified" ? "verified · " : ""}
                    {r.source} · {STATUS_TEXT[r.status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <button onClick={save} disabled={pending || !title.trim() || !slug} className="btn btn-primary self-start">
            {pending ? "Creating…" : "Create hub (as draft)"}
            {!pending && <Icon name="arrow" size={15} />}
          </button>
        </section>
      )}
    </div>
  );
}
