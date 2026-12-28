"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { PlatformIcon } from "@/components/PlatformIcon";
import { SubmitButton } from "@/components/SubmitButton";
import { categoryForPlatform, LINK_CATEGORIES, PLATFORM_GROUPS } from "@/lib/categories";
import { detectPlatform } from "@/lib/discovery/platforms";
import { PLATFORM_LABELS, type Platform } from "@/lib/discovery/types";
import { cleanPastedUrl } from "@/lib/paste";

export interface ComposerLink {
  label: string;
  url: string;
  platform: string;
  section: string | null;
}

/** Sharp Swiss link composer with live platform detection, smart paste, and one-click categories. */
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
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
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

  function applyUrl(next: string) {
    setUrl(next);
    setPasteNotice(null);
    if (!sectionTouched && next.trim().length >= 4) {
      const p = detectPlatform(next);
      const cat = categoryForPlatform(p);
      if (cat) setSection(cat.name);
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const raw = e.clipboardData.getData("text/plain");
    if (!raw) return;
    const cleaned = cleanPastedUrl(raw);
    if (cleaned === raw) return; // let native paste run untouched for already-clean URLs

    e.preventDefault();
    const el = e.currentTarget;
    const hasSelection = el.selectionStart !== null && el.selectionEnd !== null && el.selectionStart !== el.selectionEnd;
    if (hasSelection && el.value.length > 0 && !/^https?:\/\//i.test(cleaned)) {
      const next = el.value.slice(0, el.selectionStart!) + cleaned + el.value.slice(el.selectionEnd!);
      applyUrl(next);
    } else {
      applyUrl(cleaned);
    }
  }

  async function pasteFromClipboard() {
    try {
      const raw = await navigator.clipboard.readText();
      const cleaned = cleanPastedUrl(raw);
      if (cleaned) {
        applyUrl(cleaned);
      } else {
        setPasteNotice("Clipboard is empty.");
      }
    } catch {
      setPasteNotice("Use Ctrl/⌘+V or long-press Paste inside the URL field.");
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
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
            <label htmlFor={`${id ?? "link"}-url`} className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              URL
            </label>
            <div className="flex items-center gap-2">
              {url.trim().length >= 4 && (
                <span className="inline-flex items-center gap-1.5 border border-[var(--line-strong)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#F4F2EE]">
                  <PlatformIcon platform={effectivePlatform} size={16} />
                  <span>{PLATFORM_LABELS[effectivePlatform]}</span>
                  {suggestedCategory && (
                    <span className="text-[#FF2A1F]">/ {suggestedCategory.name}</span>
                  )}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-stretch border border-[var(--line-strong)] bg-[var(--surface)] focus-within:border-[var(--ink)]">
            <input
              id={`${id ?? "link"}-url`}
              type="text"
              name="url"
              value={url}
              onChange={(e) => applyUrl(e.target.value)}
              onPaste={handlePaste}
              placeholder="https://github.com/you or example.com"
              required
              maxLength={2048}
              inputMode="url"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full min-w-0 bg-transparent px-3.5 py-2.5 font-mono text-base font-normal normal-case tracking-normal text-[var(--ink)] placeholder:text-[var(--ink-dim)] outline-none sm:text-sm"
            />
            {url ? (
              <button
                type="button"
                onClick={() => applyUrl("")}
                aria-label="Clear URL"
                className="shrink-0 cursor-pointer border-l border-[var(--line)] px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] transition hover:bg-[var(--surface-2)] hover:text-[#F4F2EE]"
              >
                ×
              </button>
            ) : (
              <button
                type="button"
                onClick={pasteFromClipboard}
                className="shrink-0 cursor-pointer border-l border-[var(--line)] px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] transition hover:bg-[var(--surface-2)] hover:text-[#F4F2EE]"
              >
                PASTE
              </button>
            )}
          </div>
          {pasteNotice && (
            <p className="font-mono text-[11px] text-[var(--ink-muted)]">{pasteNotice}</p>
          )}
        </div>

        <label className="label">
          <span>
            LABEL <span className="font-normal text-[var(--ink-dim)]">(AUTO IF EMPTY)</span>
          </span>
          <input
            name="label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Display name (optional)"
            maxLength={80}
            autoComplete="off"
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
              Auto ({url.trim().length >= 4 ? PLATFORM_LABELS[detected] : "Detect"})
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
            placeholder="Custom category name"
            aria-label="Custom category name"
            autoComplete="off"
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
