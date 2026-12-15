import { safeFetch } from "./ssrf";
import type { DiscoveredLink, LinkStatus } from "./types";

/**
 * 404/410 → "dead". Network failure is "unknown" (we cannot tell a bot-block from an outage).
 * 401/403/405/429/5xx/999 are typical bot-protection responses → "unknown", never "dead".
 */
export async function checkUrl(url: string): Promise<LinkStatus> {
  try {
    let res = await safeFetch(url, { method: "HEAD", timeoutMs: 5000 });
    if (res.status === 405 || res.status === 403 || res.status === 501 || res.status === 400) {
      res = await safeFetch(url, { method: "GET", timeoutMs: 5000 });
    }
    if (res.status >= 200 && res.status < 300) return "ok";
    if (res.status === 404 || res.status === 410) return "dead";
    return "unknown";
  } catch {
    return "unknown";
  }
}

/** Verifies links with bounded concurrency and an overall time budget. */
export async function verifyLinks(links: DiscoveredLink[], concurrency = 6, budgetMs = 12000): Promise<DiscoveredLink[]> {
  const out = links.map((l) => ({ ...l }));
  const deadline = Date.now() + budgetMs;
  let next = 0;
  async function worker() {
    while (next < out.length && Date.now() < deadline) {
      const i = next++;
      out[i].status = await checkUrl(out[i].url);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, out.length) }, worker));
  return out;
}
