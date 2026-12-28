"use client";

import { useRef, useState, useTransition } from "react";
import { removeBackground, removeProfileImage, setBackground, setProfileImage } from "@/app/dashboard/actions";

const MAX_SIDE = 2400;
const SQUARE_SIDE = 1024;
const SERVER_LIMIT = 4 * 1024 * 1024;

/** Downscales big photos in the browser so uploads are small and fast. Falls back to the original file on any failure. */
export async function prepare(file: File, square: boolean): Promise<Blob> {
  try {
    if (!square && file.size <= 1.2 * 1024 * 1024 && file.type !== "image/png") return file;
    const bmp = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    if (square) {
      // Centre-crop to a square so the profile picture always fits its frame.
      const side = Math.min(bmp.width, bmp.height);
      const out = Math.min(side, SQUARE_SIDE);
      canvas.width = canvas.height = out;
      canvas.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
    } else {
      const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    }
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.85));
    return blob && (square || blob.size < file.size) ? blob : file;
  } catch {
    return file;
  }
}

const COPY = {
  background: { id: "bg-file", alt: "Current banner", empty: "No banner yet (a colour gradient is used)", hint: "JPG, PNG or WebP · landscape works best" },
  profile: { id: "profile-file", alt: "Current profile picture", empty: "No picture", hint: "JPG, PNG or WebP · cropped to a square from the centre" },
} as const;

export function ImageUploader({ pageId, current, kind }: { pageId: string; current: string | null; kind: "background" | "profile" }) {
  const square = kind === "profile";
  const copy = COPY[kind];
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    start(async () => {
      const blob = await prepare(file, square);
      if (blob.size > SERVER_LIMIT) return setError("Image is too large even after resizing (max 4 MB).");
      const fd = new FormData();
      fd.set("file", blob, kind);
      const res = await (square ? setProfileImage : setBackground)(pageId, fd);
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className={`relative overflow-hidden rounded-xl border ${square ? "aspect-square w-40" : "aspect-[16/7] w-full"} border-[var(--border)] bg-[var(--surface-muted)]`}>
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element -- own storage URL, preview only
          <img src={current} alt={copy.alt} className="h-full w-full object-cover" />
        ) : (
          <p className="flex h-full items-center justify-center p-2 text-center text-sm text-[var(--ink-muted)]">{copy.empty}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={onPick} className="sr-only" id={copy.id} />
        <button type="button" disabled={pending} onClick={() => input.current?.click()}
          className="btn btn-primary btn-sm">
          {pending ? "Uploading…" : current ? "Replace image" : "Upload image"}
        </button>
        {current && (
          <button type="button" disabled={pending} onClick={() => start(async () => { await (square ? removeProfileImage : removeBackground)(pageId); })}
            className="btn btn-secondary btn-sm">Remove</button>
        )}
        <span className="text-xs text-[var(--ink-muted)]">{copy.hint}</span>
      </div>
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
    </div>
  );
}
