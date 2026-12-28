"use client";

import { useRef, useState, useTransition } from "react";
import { addPhoto } from "@/app/dashboard/actions";
import { Icon } from "@/components/Icon";
import { prepare } from "@/components/ImageUploader";

const SERVER_LIMIT = 4 * 1024 * 1024;

/** Uploads one or several gallery photos, one after the other, shrinking each in the browser first. */
export function PhotoUploader({ pageId, free }: { pageId: string; free: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = [...(e.target.files ?? [])];
    const files = picked.slice(0, free);
    e.target.value = "";
    if (files.length === 0) return;
    setError(picked.length > files.length ? `Only ${free} more fit on this page.` : null);
    start(async () => {
      for (const [i, file] of files.entries()) {
        setProgress(`Uploading ${i + 1} of ${files.length}…`);
        const blob = await prepare(file, false);
        if (blob.size > SERVER_LIMIT) { setError(`${file.name} is too large (max 4 MB).`); continue; }
        const fd = new FormData();
        fd.set("file", blob, "photo");
        const res = await addPhoto(pageId, fd);
        if (!res.ok) { setError(res.error); break; }
      }
      setProgress("");
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={onPick} className="sr-only" id="photo-files" />
      <button type="button" disabled={pending || free <= 0} onClick={() => input.current?.click()} className="btn btn-primary btn-sm">
        <Icon name="plus" size={13} /> {pending ? progress || "UPLOADING…" : "ADD PHOTOS"}
      </button>
      <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
        {free > 0 ? `${free} / 24 FREE` : "24 / 24 FULL"}
      </span>
      {error && <p role="alert" className="w-full font-mono text-xs text-[#FF2A1F]">{error}</p>}
    </div>
  );
}
