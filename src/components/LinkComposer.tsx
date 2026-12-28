"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { PlatformIcon } from "@/components/PlatformIcon";
import { SubmitButton } from "@/components/SubmitButton";
import { categoryForPlatform, LINK_CATEGORIES, PLATFORM_GROUPS } from "@/lib/categories";
import { detectPlatform } from "@/lib/discovery/platforms";
import { PLATFORM_LABELS, type Platform } from "@/lib/discovery/types";

export interface ComposerLink {
  label: string;
  url: string;
  platform: string;
  section: string | null;
}

/**
 * Smart link composer with live platform detection, auto-suggested category,
 * one-click category chips, and grouped icon override dropdown.
 */
export function LinkComposer({
  action,
  link,
  existingSections,
  submitLabel,
  pendingText,
  id,
}: {
  action: (formData: FormData) => Promise<void>;
  link?: ComposerLink;
  existingSections: string[];
  submitLabel: string;
  pendingText: string;
  id?: string;
}) {
  const [url, setUrl] = useState(link?.url ?? "");
  const [label, setLabel] = useState(link?.label ?? "");
  const [platformChoice, setPlatformChoice] = useState(link?.platform ?? "auto");
  const [section, setSection] = useState(link?.section ?? "");
  const [sectionTouched, setSectionTouched] = useState(Boolean(link?.section));
  const [showCustom, setShowCustom] = useState(
    Boolean(link?.section && !LINK_CATEGORIES.some((c) => c.name.toLowerCase() === link.section?.toLowerCase()) && !existingSections.includes(link.section)),
  );

  const detected: Platform = url.trim().length >= 4 ? detectPlatform(url) : "other";
  const effectivePlatform: Platform =
    platformChoice === "auto" ? detected : (platformChoice as Platform);
  const suggestedCategory = categoryForPlatform(effectivePlatform);

  // Deduplicate any custom user sections that aren't already in LINK_CATEGORIES
  const curatedNames = new Set(LINK_CATEGORIES.map((c) => c.name.toLowerCase()));
  const customExisting = existingSections.filter((s) => !curatedNames.has(s.toLowerCase()));

  function handleUrlChange(next: string) {
    setUrl(next);
    if (!sectionTouched && next.trim().length >= 4) {
      const p = detectPlatform(next);
      const cat = categoryForPlatform(p);
      if (cat) setSection(cat.name);
    }
  }

  function pickCategory(name: string) {
    setSectionTouched(true);
    setShowCustom(false);
    setSection(name);
  }

  return (
    <form id={id} action={action} className="flex flex-col gap-4">
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="sm:col-span-2 flex flex-col gap-1.5">
          <label className="label">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span>Web address (URL)</span>
              {url.trim().length >= 4 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
                  <PlatformIcon platform={effectivePlatform} size={18} />
                  <span>{PLATFORM_LABELS[effectivePlatform]}</span>
                  {suggestedCategory && (
                    <span className="text-[var(--ink-muted)]">· {suggestedCategory.name}</span>
                  )}
                </span>
              )}
            </span>
            <input
              name="url"
              value={url}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="spotify.com/artist/…, github.com/…, figma.com/…, or any website"
              required
              maxLength={2048}
              inputMode="url"
              autoCapitalize="none"
              className="input font-mono text-xs sm:text-sm"
            />
          </label>
        </div>

        <label className="label">
          <span>
            Link label <span className="text-xs font-normal text-[var(--ink-muted)]">(optional)</span>
          </span>
          <input
            name="label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Auto-filled from the address if left blank"
            maxLength={80}
            className="input"
          />
        </label>

        <label className="label">
          Platform icon
          <select
            name="platform"
            value={platformChoice}
            onChange={(e) => setPlatformChoice(e.target.value)}
            className="input"
          >
            <option value="auto">
              Auto-detect ({url.trim().length >= 4 ? PLATFORM_LABELS[detected] : "recommended"})
            </option>
            {PLATFORM_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.platforms.map((p) => (
                  <option key={p} value={p}>
                    {PLATFORM_LABELS[p]}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>

      {/* One-click Category selector */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-[var(--ink)]">Category</span>
          {!sectionTouched && suggestedCategory && url.trim().length >= 4 && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--teal)]">
              <Icon name="sparkles" size={12} /> Auto-matched to {suggestedCategory.name}
            </span>
          )}
        </div>

        <input type="hidden" name="section" value={section} />

        <div className="flex flex-wrap gap-1.5">
          {LINK_CATEGORIES.map((c) => {
            const active = !showCustom && section.toLowerCase() === c.name.toLowerCase();
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => pickCategory(c.name)}
                aria-pressed={active}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                }`}
              >
                <Icon name={c.icon} size={13} />
                {c.name}
              </button>
            );
          })}

          {customExisting.map((sec) => {
            const active = !showCustom && section === sec;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => pickCategory(sec)}
                aria-pressed={active}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                }`}
              >
                <Icon name="link" size={12} />
                {sec}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setSectionTouched(true);
              setShowCustom(false);
              setSection("");
            }}
            aria-pressed={!showCustom && section === ""}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              !showCustom && section === ""
                ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
            }`}
          >
            Uncategorized
          </button>

          <button
            type="button"
            onClick={() => {
              setSectionTouched(true);
              setShowCustom(true);
            }}
            aria-pressed={showCustom}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              showCustom
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                : "border-dashed border-[var(--border-strong)] bg-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]"
            }`}
          >
            <Icon name="plus" size={12} /> Custom…
          </button>
        </div>

        {showCustom && (
          <input
            type="text"
            value={section}
            onChange={(e) => setSection(e.target.value)}
            maxLength={40}
            placeholder="Type your custom category heading (e.g. Press Kit)"
            aria-label="Custom category name"
            className="input mt-1 max-w-sm"
          />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <SubmitButton className="btn btn-primary" pendingText={pendingText}>
          {submitLabel}
        </SubmitButton>
      </div>
    </form>
  );
}
