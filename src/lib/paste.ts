import { slugify } from "@/lib/slug";

const INVISIBLE_RE = /[\u200B-\u200D\uFEFF\u2060]/g;
const URL_IN_TEXT_RE = /https?:\/\/[^\s<>'"]+/i;

/**
 * Cleans text pasted into a URL field:
 * - Removes invisible zero-width characters and collapses surrounding whitespace.
 * - Extracts the first http(s) URL when the clipboard holds a share snippet
 *   (e.g. "Listen here https://open.spotify.com/artist/abc!").
 */
export function cleanPastedUrl(raw: string): string {
  const cleaned = raw.replace(INVISIBLE_RE, "").trim();
  if (!cleaned) return "";

  const match = cleaned.match(URL_IN_TEXT_RE);
  if (match) return trimTrailingPunctuation(match[0]);

  return cleaned.replace(/\s+/g, "");
}

function trimTrailingPunctuation(url: string): string {
  let out = url;
  while (/[.,;:!?]+$/.test(out)) out = out.slice(0, -1);
  if (out.endsWith(")") && !out.includes("(")) out = out.slice(0, -1);
  return out;
}

/**
 * Cleans text pasted into the hub ADDRESS (slug) field:
 * - Removes invisible characters and whitespace.
 * - If a full http(s) URL is pasted, extracts the last non-empty path segment
 *   (or first hostname label when there is no path) before slugifying.
 */
export function cleanPastedSlug(raw: string): string {
  const cleaned = raw.replace(INVISIBLE_RE, "").trim();
  if (!cleaned) return "";

  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const u = new URL(cleaned);
      const segments = u.pathname.split("/").filter(Boolean);
      const candidate =
        segments.length > 0
          ? decodeURIComponent(segments[segments.length - 1])
          : u.hostname.replace(/^www\./i, "").split(".")[0];
      return slugify(candidate);
    } catch {
      /* fall through to plain slugify */
    }
  }

  return slugify(cleaned);
}
