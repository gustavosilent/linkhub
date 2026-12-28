"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";

export function CopyLinkButton({
  value,
  label = "Copy link",
  className = "btn btn-secondary btn-sm",
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older or restricted contexts
      const el = document.createElement("textarea");
      el.value = value;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } finally {
        document.body.removeChild(el);
      }
    }
  }

  return (
    <button type="button" onClick={onCopy} className={className} aria-live="polite">
      <Icon name={copied ? "check" : "copy"} size={14} className={copied ? "text-[var(--teal)]" : undefined} />
      <span>{copied ? "Copied!" : label}</span>
    </button>
  );
}
