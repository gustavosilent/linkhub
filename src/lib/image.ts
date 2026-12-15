export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // matches the storage bucket limit

export interface SniffedImage { mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" }

/** Identifies an image by its magic bytes. The client-supplied type or file name is never trusted. */
export function sniffImage(b: Uint8Array): SniffedImage | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return { mime: "image/png", ext: "png" };
  if (b.length >= 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

const BG_RE = /^(?:https:\/\/[a-z0-9]{10,30}\.supabase\.co|http:\/\/127\.0\.0\.1:54321)\/storage\/v1\/object\/public\/page-images\/([0-9a-f-]{36})\/([A-Za-z0-9._-]+)$/;

/** Storage object path ("<uid>/<file>") for one of OUR background URLs, else null. */
export function storagePathFromUrl(url: string | null | undefined): string | null {
  const m = url?.match(BG_RE);
  return m ? `${m[1]}/${m[2]}` : null;
}

/** Hosts we are willing to download artist photos / cover art from. */
export function isImportableImageHost(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
    const h = u.hostname.toLowerCase();
    return h === "coverartarchive.org" || h.endsWith(".dzcdn.net") || h === "archive.org" || h.endsWith(".archive.org");
  } catch {
    return false;
  }
}
