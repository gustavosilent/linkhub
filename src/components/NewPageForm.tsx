"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createPage } from "@/app/dashboard/actions";
import { Icon, type IconName } from "@/components/Icon";
import { slugify } from "@/lib/slug";

const STARTERS: { id: string; label: string; icon: IconName; titleHint: string; bioHint: string }[] = [
  {
    id: "projects",
    label: "Personal & Projects",
    icon: "projects",
    titleHint: "Alex Rivera",
    bioHint: "Developer & designer sharing apps, repos, and creative experiments.",
  },
  {
    id: "music",
    label: "Music & Releases",
    icon: "music",
    titleHint: "Midnight Echo",
    bioHint: "Independent producer — new singles, Bandcamp releases, and live dates.",
  },
  {
    id: "social",
    label: "Creator & Social",
    icon: "social",
    titleHint: "Studio Mila",
    bioHint: "Videos, newsletters, social profiles, and where to follow along.",
  },
  {
    id: "community",
    label: "Community / Event",
    icon: "community",
    titleHint: "Synth Club",
    bioHint: "Monthly meetups, Discord server, ticket links, and shared photos.",
  },
];

/** Create a blank hub page with instant URL preview, optional bio, and guided starter focus. */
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
  const [focus, setFocus] = useState(STARTERS[0].id);
  const [title, setTitle] = useState("");
  const [bio, setBio] = useState("");
  const [slug, setSlug] = useState<string | null>(null); // null = follow the title
  const [error, setError] = useState<string | null>(null);
  const address = slug ?? slugify(title);
  const starter = STARTERS.find((s) => s.id === focus) ?? STARTERS[0];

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
    <form onSubmit={submit} className="card flex flex-col gap-5 p-5 sm:p-6">
      {!parentId && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            What is this LinkHub mainly for?
          </p>
          <div className="flex flex-wrap gap-2">
            {STARTERS.map((s) => {
              const active = focus === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setFocus(s.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Icon name={s.icon} size={13} />
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <label className="label">
        Hub name
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={120}
          placeholder={parentId ? "Album, project, or event name" : starter.titleHint}
          className="input"
        />
      </label>

      <label className="label">
        Your LinkHub address
        <div className="flex items-stretch overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] focus-within:border-[var(--accent)] focus-within:ring-3 focus-within:ring-[var(--accent)]/15">
          <span className="hidden items-center border-r border-[var(--border)] bg-[var(--surface-muted)] px-3 font-mono text-xs text-[var(--ink-muted)] sm:inline-flex">
            {prefix}
          </span>
          <input
            value={address}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
            required
            maxLength={40}
            autoCapitalize="none"
            placeholder="your-address"
            className="w-full bg-transparent px-3.5 py-2.5 font-mono text-sm font-medium text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]/60"
          />
        </div>
        <span className="flex items-center gap-1.5 font-mono text-xs font-normal text-[var(--ink-muted)]">
          <Icon name="globe" size={13} />
          Live URL preview:{" "}
          <strong className="text-[var(--ink)]">
            {prefix}
            {address || "your-address"}
          </strong>
        </span>
      </label>

      <label className="label">
        <span className="flex items-center justify-between">
          Short intro / bio
          <span className="text-xs font-normal text-[var(--ink-muted)]">Optional</span>
        </span>
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={500}
          rows={2}
          placeholder={starter.bioHint}
          className="input"
        />
      </label>

      {error && (
        <p role="alert" className="rounded-xl border border-red-300/60 bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button disabled={pending} className="btn btn-primary px-6 py-2.5">
          {pending ? "Creating your hub…" : welcomeMode ? "Claim my LinkHub" : "Create hub"}
          {!pending && <Icon name="arrow" size={16} />}
        </button>
        <span className="text-xs text-[var(--ink-muted)]">
          Next step: add music, socials, projects &amp; photos.
        </span>
      </div>
    </form>
  );
}
