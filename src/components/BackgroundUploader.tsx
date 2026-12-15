"use client";

import { useRef, useState, useTransition } from "react";
import { removeBackground, setBackground } from "@/app/dashboard/actions";

const MAX_SIDE = 2400;
const SERVER_LIMIT = 4 * 1024 * 1024;

/** Downscales big photos in the browser so uploads are small and fast. Falls back to the original file on any failure. */
async function prepare(file: File): Promise<Blob> {
  try {
    if (file.size <= 1.2 * 1024 * 1024 && file.type !== "image/png") return file;
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.85));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export function BackgroundUploader({ pageId, current }: { pageId: string; current: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    start(async () => {
      const blob = await prepare(file);
      if (blob.size > SERVER_LIMIT) return setError("Image is too large even after resizing (max 4 MB).");
      const fd = new FormData();
      fd.set("file", blob, "background");
      const res = await setBackground(pageId, fd);
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[16/7] w-full overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900">
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element -- own storage URL, preview only
          <img src={current} alt="Current background" className="h-full w-full object-cover" />
        ) : (
          <p className="flex h-full items-center justify-center text-sm text-zinc-500">No background yet (a colour gradient or your cover art is used)</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={onPick} className="sr-only" id="bg-file" />
        <button type="button" disabled={pending} onClick={() => input.current?.click()}
          className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black">
          {pending ? "Uploading…" : current ? "Replace image" : "Upload image"}
        </button>
        {current && (
          <button type="button" disabled={pending} onClick={() => start(async () => { await removeBackground(pageId); })}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Remove</button>
        )}
        <span className="text-xs text-zinc-500">JPG, PNG or WebP · landscape works best</span>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
