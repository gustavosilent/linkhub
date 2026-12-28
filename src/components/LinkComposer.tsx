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

/** Sharp Swiss link composer with live platform detection and one-click categories. */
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
    Boolean(
      link?.section &&
        !LINK_CATEGORIES.some((c) => c.name.toLowerCase() === link.section?.toLowerCase()) &&
        !existingSections.includes(link.section),
    ),
  );

  const detected: Platform = url.trim().length >= 4 ? detectPlatform(url) : "other";
  const effectivePlatform: Platform =
    platformChoice === "auto" ? detected : (platformChoice as Platform);
  const suggestedCategory = categoryForPlatform(effectivePlatform);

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
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label sm:col-span-2">
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span>URL</span>
            {url.trim().length >= 4 && (
              <span className="inline-flex items-center gap-1.5 border border-[var(--line-strong)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#F4F2EE]">
                <PlatformIcon platform={effectivePlatform} size={16} />
                <span>{PLATFORM_LABELS[effectivePlatform]}</span>
                {suggestedCategory && (
                  <span className="text-[#FF2A1F]">/ {suggestedCategory.name}</span>
                )}
              </span>
            )}
          </span>
          <input
            name="url"
            value={url}
            onChange={(e) => handleUrlChange(e.target.value)}
            placeholder="HTTPS://GITHUB.COM/YOU OR ANY URL"
            required
            maxLength={2048}
            inputMode="url"
            autoCapitalize="none"
            className="input"
          />
        </label>

        <label className="label">
          <span>
            LABEL <span className="font-normal text-[var(--ink-dim)]">(AUTO IF EMPTY)</span>
          </span>
          <input
            name="label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="NAME"
            maxLength={80}
            className="input"
          />
        </label>

        <label className="label">
          ICON
          <select
            name="platform"
            value={platformChoice}
            onChange={(e) => setPlatformChoice(e.target.value)}
            className="input"
          >
            <option value="auto">
              AUTO ({url.trim().length >= 4 ? PLATFORM_LABELS[detected].toUpperCase() : "DETECT"})
            </option>
            {PLATFORM_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label.toUpperCase()}>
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

      {/* Category selector */}
      <div className="flex flex-col gap-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
          CATEGORY
        </span>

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
                className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] transition ${
                  active
                    ? "border-[#F4F2EE] bg-[#F4F2EE] text-[#080808]"
                    : "border-[var(--line)] bg-transparent text-[var(--ink-muted)] hover:border-[var(--line-strong)] hover:text-[#F4F2EE]"
                }`}
              >
                <Icon name={c.icon} size={11} />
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
                className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] transition ${
                  active
                    ? "border-[#F4F2EE] bg-[#F4F2EE] text-[#080808]"
                    : "border-[var(--line)] bg-transparent text-[var(--ink-muted)] hover:border-[var(--line-strong)] hover:text-[#F4F2EE]"
                }`}
              >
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
            className={`inline-flex cursor-pointer items-center border px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] transition ${
              !showCustom && section === ""
                ? "border-[#FF2A1F] bg-[#FF2A1F] text-[#F4F2EE]"
                : "border-[var(--line)] bg-transparent text-[var(--ink-muted)] hover:border-[var(--line-strong)] hover:text-[#F4F2EE]"
            }`}
          >
            NONE
          </button>

          <button
            type="button"
            onClick={() => {
              setSectionTouched(true);
              setShowCustom(true);
            }}
            aria-pressed={showCustom}
            className={`inline-flex cursor-pointer items-center border border-dashed px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] transition ${
              showCustom
                ? "border-[#F4F2EE] bg-[#F4F2EE] text-[#080808]"
                : "border-[var(--line-strong)] bg-transparent text-[var(--ink-muted)] hover:text-[#F4F2EE]"
            }`}
          >
            + CUSTOM
          </button>
        </div>

        {showCustom && (
          <input
            type="text"
            value={section}
            onChange={(e) => setSection(e.target.value)}
            maxLength={40}
            placeholder="CUSTOM CATEGORY NAME"
            aria-label="Custom category name"
            className="input mt-1 max-w-xs"
          />
        )}
      </div>

      <div className="pt-1">
        <SubmitButton className="btn btn-primary" pendingText={pendingText}>
          {submitLabel}
        </SubmitButton>
      </div>
    </form>
  );
}
