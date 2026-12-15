"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createPage } from "@/app/dashboard/actions";
import type { Candidate, DiscoveredLink, DiscoveryResult } from "@/lib/discovery/types";
import { slugify } from "@/lib/slug";

type Kind = "artist" | "release";
interface Row extends DiscoveredLink { selected: boolean }

const STATUS_TEXT: Record<DiscoveredLink["status"], string> = {
  ok: "reachable", dead: "link appears broken", unknown: "could not verify", unchecked: "not checked",
};

export function DiscoveryFlow({ type, parentId, parentTitle }: { type: Kind; parentId: string | null; parentTitle: string | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(parentTitle && type === "release" ? parentTitle + " " : "");
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [picked, setPicked] = useState<Candidate | null>(null);
  const [result, setResult] = useState<DiscoveryResult | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState<null | "search" | "links">(null);
  const [error, setError] = useState<string | null>(null);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setBusy("search"); setCandidates(null); setPicked(null); setResult(null);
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
      const res = await fetch("/api/discover/links", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, mbid: c.mbid }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not fetch links");
      const r = json as DiscoveryResult;
      setResult(r);
      setRows(r.links.map((l) => ({ ...l, selected: l.status !== "dead" })));
      setTitle(r.title);
      setSlug(slugify(r.title));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not fetch links");
      setPicked(null);
    } finally { setBusy(null); }
  }

  function save() {
    if (!picked || !result) return;
    setError(null);
    startTransition(async () => {
      const res = await createPage({
        parentId, mbid: picked.mbid, title, slug, artworkUrl: result.artworkUrl,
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
      <form onSubmit={search} className="flex gap-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} minLength={2} maxLength={100} required
          placeholder={type === "artist" ? "Artist or band name" : "Album or single title"}
          aria-label="Search" className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900" />
        <button disabled={busy !== null} className="rounded-lg bg-black px-4 py-2 font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black">
          {busy === "search" ? "Searching…" : "Search"}
        </button>
      </form>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {candidates && !result && (
        candidates.length === 0 ? <p className="text-sm text-zinc-500">No matches. Try a different spelling.</p> : (
          <ul className="flex flex-col gap-2">
            {candidates.map((c) => (
              <li key={c.mbid}>
                <button onClick={() => choose(c)} disabled={busy !== null}
                  className="w-full rounded-xl border border-zinc-200 px-4 py-3 text-left hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-800 dark:hover:bg-zinc-900">
                  <span className="font-medium">{c.name}</span>
                  {c.detail && <span className="ml-2 text-sm text-zinc-500">{c.detail}</span>}
                  {busy === "links" && picked?.mbid === c.mbid && <span className="ml-2 text-sm">Finding links… this can take up to a minute</span>}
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
                    {r.source} · {STATUS_TEXT[r.status]}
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
