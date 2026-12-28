"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";

export function CopyLinkButton({
  value,
  label = "COPY URL",
  className = "btn btn-secondary btn-sm",
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  function flash(next: "copied" | "error") {
    setStatus(next);
    setTimeout(() => setStatus("idle"), 2000);
  }

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(value);
      flash("copied");
      return;
    } catch {
      /* fall through to legacy copy */
    }

    const el = document.createElement("textarea");
    el.value = value;
    el.readOnly = true;
    el.style.position = "fixed";
    el.style.left = "-9999px";
    el.style.top = "0";
    el.style.fontSize = "16px"; // avoids iOS Safari zoom on focus/select
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.focus({ preventScroll: true });
    el.select();
    el.setSelectionRange(0, value.length);
    try {
      const ok = document.execCommand("copy");
      flash(ok ? "copied" : "error");
    } catch {
      flash("error");
    } finally {
      document.body.removeChild(el);
    }
  }

  return (
    <button type="button" onClick={onCopy} className={className} aria-live="polite">
      <Icon
        name={status === "copied" ? "check" : "copy"}
        size={12}
        className={status === "copied" ? "text-[#22C55E]" : status === "error" ? "text-[#FF2A1F]" : undefined}
      />
      <span>{status === "copied" ? "COPIED" : status === "error" ? "FAILED" : label}</span>
    </button>
  );
}
