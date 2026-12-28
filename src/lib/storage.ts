import "server-only";
import { del, put } from "@vercel/blob";
import { blobPathFromUrl, type SniffedImage } from "@/lib/image";

/** Stores validated image bytes in the caller's own folder and returns the public URL. */
export async function putPageImage(userId: string, pageId: string, bytes: Uint8Array, kind: SniffedImage): Promise<string> {
  const { url } = await put(`page-images/${userId}/${pageId}-${crypto.randomUUID()}.${kind.ext}`, Buffer.from(bytes), {
    access: "public",
    contentType: kind.mime,
    cacheControlMaxAge: 31536000,
    addRandomSuffix: false,
  });
  return url;
}

/**
 * Deletes only images inside the caller's own folder. Preview and development deployments share the production
 * Blob store while their database is a copy, so they never delete: the file may still be live in production.
 */
export async function removePageImage(userId: string, url: string | null | undefined): Promise<void> {
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return;
  if (url && blobPathFromUrl(url)?.startsWith(`page-images/${userId}/`)) await del(url);
}
