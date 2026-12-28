"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createPage } from "@/app/dashboard/actions";
import { cleanPastedSlug } from "@/lib/paste";
import { slugify } from "@/lib/slug";

/** Minimal Swiss form: 3 fields only, mobile-safe fonts, smart URL/name paste into address. */
export function NewPageForm({
  parentId,
  prefix,
  welcomeMode = false,
}: {
  parentId: string | null;
  prefix: string;
  welcomeMode?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState("");
  const [bio, setBio] = useState("");
  const [slug, setSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const address = slug ?? slugify(title);

  function handleSlugChange(val: string) {
    const normalized = val.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "").slice(0, 40);
    setSlug(normalized);
  }

  function handleSlugPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const raw = e.clipboardData.getData("text/plain");
    if (!raw) return;
    e.preventDefault();
    setSlug(cleanPastedSlug(raw));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await createPage({
        parentId,
        mbid: null,
        title,
        bio: bio.trim() || null,
        slug: address,
        artworkUrl: null,
        imageUrl: null,
        links: [],
      });
      if (res.ok) {
        setTitle("");
        setBio("");
        setSlug(null);
        router.push(`/dashboard/pages/${res.id}?welcome=1`);
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <form onSubmit={submit} className="frame flex flex-col gap-5 p-6 sm:p-8">
      <label className="label">
        NAME
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={120}
          placeholder={parentId ? "Project, album, or event" : "Alex Rivera"}
          autoComplete="off"
          className="input"
        />
      </label>

      <label className="label">
        ADDRESS
        <div className="flex items-stretch border border-[var(--line-strong)] bg-[var(--surface)] focus-within:border-[var(--ink)]">
          <span className="hidden items-center border-r border-[var(--line)] bg-[var(--surface-2)] px-3 font-mono text-xs normal-case tracking-normal text-[var(--ink-muted)] sm:inline-flex">
            {prefix}
          </span>
          <input
            value={address}
            onChange={(e) => handleSlugChange(e.target.value)}
            onPaste={handleSlugPaste}
            required
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="your-address"
            className="w-full min-w-0 bg-transparent px-3.5 py-2.5 font-mono text-base font-normal normal-case tracking-normal text-[#F4F2EE] outline-none placeholder:text-[var(--ink-dim)] sm:text-sm"
          />
        </div>
        <span className="break-all font-mono text-[11px] font-normal normal-case tracking-normal text-[var(--ink-dim)]">
          {prefix}
          <span className="text-[var(--ink-muted)]">{address || "your-address"}</span>
        </span>
      </label>

      <label className="label">
        <span className="flex items-center justify-between">
          BIO
          <span className="text-[10px] font-normal text-[var(--ink-dim)]">OPTIONAL</span>
        </span>
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={500}
          rows={2}
          placeholder="One line about what you make."
          className="input"
        />
      </label>

      {error && (
        <p role="alert" className="border border-[#FF2A1F] bg-[#FF2A1F]/10 px-3 py-2 font-mono text-xs text-[#FF2A1F]">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-4 pt-1">
        <button disabled={pending} className="btn btn-primary px-6 py-3">
          <span className="dot-red" aria-hidden="true" />
          <span>{pending ? "CREATING…" : welcomeMode ? "CREATE LINKHUB" : "CREATE PAGE"}</span>
          {!pending && <span aria-hidden="true">→</span>}
        </button>
      </div>
    </form>
  );
}
