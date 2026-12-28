"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createPage } from "@/app/dashboard/actions";
import { PlatformIcon } from "@/components/PlatformIcon";
import type { Candidate, DiscoveredLink, DiscoveryResult } from "@/lib/discovery/types";
import { cleanPastedUrl } from "@/lib/paste";
import { slugify } from "@/lib/slug";

type Kind = "artist" | "release";
type Mode = "name" | "link";
interface Row extends DiscoveredLink { selected: boolean }

const SOURCE_NAME: Record<Candidate["source"], string> = { musicbrainz: "MUSICBRAINZ", deezer: "DEEZER", apple_music: "APPLE MUSIC" };
const STATUS_TEXT: Record<DiscoveredLink["status"], string> = {
  ok: "OK", dead: "DEAD", unknown: "UNVERIFIED", unchecked: "UNCHECKED",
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
    const cleaned = cleanPastedUrl(pastedUrl);
    const target = /^[a-z][a-z0-9+.-]*:/i.test(cleaned) ? cleaned : `https://${cleaned}`;
    try {
      const res = await fetch("/api/discover/from-url", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, url: target }),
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
    <div className="frame flex flex-col gap-6 p-6">
      <div role="tablist" aria-label="How to find your links" className="inline-flex self-start border border-[var(--line-strong)]">
        {([["name", "SEARCH BY NAME"], ["link", "PASTE A LINK"]] as const).map(([m, label], idx) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            onClick={() => { setMode(m); setError(null); setResult(null); setCandidates(null); }}
            className={`cursor-pointer px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] transition ${
              idx === 1 ? "border-l border-[var(--line-strong)]" : ""
            } ${
              mode === m ? "bg-[#F4F2EE] text-[#080808]" : "text-[var(--ink-muted)] hover:text-[#F4F2EE]"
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
            placeholder={type === "artist" ? "ARTIST OR BAND NAME" : "ALBUM OR SINGLE TITLE"}
            aria-label="Search"
            className="input flex-1"
          />
          <button disabled={busy !== null} className="btn btn-primary">
            {busy === "search" ? "SEARCHING…" : "SEARCH →"}
          </button>
        </form>
      ) : (
        <form onSubmit={fromLink} className="flex flex-col gap-2 sm:flex-row">
          <input
            value={pastedUrl}
            onChange={(e) => setPastedUrl(e.target.value)}
            onPaste={(e) => {
              const raw = e.clipboardData.getData("text/plain");
              const cleaned = cleanPastedUrl(raw);
              if (cleaned && cleaned !== raw) {
                e.preventDefault();
                setPastedUrl(cleaned);
              }
            }}
            required
            maxLength={500}
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={type === "artist" ? "https://open.spotify.com/artist/…" : "https://open.spotify.com/album/…"}
            aria-label="Public link"
            className="input flex-1"
          />
          <button disabled={busy !== null} className="btn btn-primary">
            {busy === "links" ? "READING…" : "FIND →"}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="border border-[#FF2A1F] bg-[#FF2A1F]/10 px-3 py-2 font-mono text-xs text-[#FF2A1F]">
          {error}
        </p>
      )}

      {candidates && !result && (
        candidates.length === 0 ? (
          <p className="muted">
            NO MATCHES. <button type="button" className="underline hover:text-[#F4F2EE]" onClick={() => setMode("link")}>PASTE A LINK</button> OR{" "}
            <button type="button" className="underline hover:text-[#F4F2EE]" onClick={startBlank}>START BLANK</button>.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--line)] border border-[var(--line)]">
            {candidates.map((c) => (
              <li key={c.key}>
                <button
                  onClick={() => choose(c)}
                  disabled={busy !== null}
                  className="flex w-full cursor-pointer flex-wrap items-center gap-3 px-4 py-3 text-left transition hover:bg-[var(--surface-2)] disabled:opacity-40"
                >
                  <span className="font-mono text-sm font-semibold text-[#F4F2EE]">{c.name}</span>
                  <span className="tag">{SOURCE_NAME[c.source]}</span>
                  {c.detail && <span className="muted">{c.detail}</span>}
                  {busy === "links" && picked?.key === c.key && (
                    <span className="ml-auto font-mono text-[10px] uppercase text-[#FF2A1F]">FINDING…</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )
      )}

      {result && (
        <section className="flex flex-col gap-5 border-t border-[var(--line)] pt-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label">TITLE
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="input" />
            </label>
            <label className="label">ADDRESS
              <input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} maxLength={40} className="input" />
            </label>
          </div>
          {rows.length > 0 && (
            <ul className="divide-y divide-[var(--line)] border border-[var(--line)]">
              {rows.map((r, i) => (
                <li key={r.url} className="flex flex-wrap items-center gap-3 p-3">
                  <input
                    type="checkbox"
                    checked={r.selected}
                    aria-label={`Include ${r.label}`}
                    className="size-4 accent-[#FF2A1F]"
                    onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, selected: e.target.checked } : x)))}
                  />
                  <PlatformIcon platform={r.platform} size={30} />
                  <div className="min-w-0 flex-1 basis-40">
                    <input
                      value={r.label}
                      maxLength={80}
                      aria-label="Label"
                      onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                      className="w-full bg-transparent font-mono text-sm font-semibold text-[#F4F2EE] outline-none"
                    />
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="block truncate font-mono text-[11px] text-[var(--ink-muted)] hover:underline">
                      {r.url}
                    </a>
                  </div>
                  <span className={`tag ${r.status === "dead" ? "border-[#FF2A1F] text-[#FF2A1F]" : ""}`}>
                    {r.source} · {STATUS_TEXT[r.status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <button onClick={save} disabled={pending || !title.trim() || !slug} className="btn btn-primary self-start">
            {pending ? "CREATING…" : parentId ? "CREATE SUB-PAGE →" : "CREATE LINKHUB →"}
          </button>
        </section>
      )}
    </div>
  );
}
