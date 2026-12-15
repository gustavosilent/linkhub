import dns from "node:dns";
import net from "node:net";
import { Agent, fetch as undiciFetch } from "undici";
import { normalizeUrl } from "./normalize";

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, o) => acc * 256 + Number(o), 0);
}

const V4_BLOCKED: Array<[string, number]> = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
];

function isPublicV4(ip: string): boolean {
  const n = ipv4ToInt(ip);
  return !V4_BLOCKED.some(([base, bits]) => {
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return ((n & mask) >>> 0) === ((ipv4ToInt(base) & mask) >>> 0);
  });
}

/** Expands any valid IPv6 string to eight 16-bit groups. */
function expandV6(ip: string): number[] | null {
  let s = ip.split("%")[0].toLowerCase();
  const dotted = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    if (!net.isIPv4(dotted[1])) return null;
    const n = ipv4ToInt(dotted[1]);
    s = s.slice(0, -dotted[1].length) + ((n >>> 16) & 0xffff).toString(16) + ":" + (n & 0xffff).toString(16);
  }
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...tail].map((g) => parseInt(g, 16));
  return groups.length === 8 && groups.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? groups : null;
}

/** True only for globally routable unicast addresses. Fails closed on anything unparseable. */
export function isPublicIp(ip: string): boolean {
  if (net.isIPv4(ip)) return isPublicV4(ip);
  if (!net.isIPv6(ip)) return false;
  const g = expandV6(ip);
  if (!g) return false;
  const allZeroUpTo = (n: number) => g.slice(0, n).every((x) => x === 0);
  if (allZeroUpTo(7)) return false; // :: and ::1
  // IPv4-mapped (::ffff:a.b.c.d) and IPv4-compatible: judge by the embedded v4 address
  if (allZeroUpTo(5) && (g[5] === 0xffff || g[5] === 0)) {
    return isPublicV4(`${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`);
  }
  if ((g[0] & 0xfe00) === 0xfc00) return false; // fc00::/7 unique local
  if ((g[0] & 0xffc0) === 0xfe80) return false; // fe80::/10 link-local
  if ((g[0] & 0xffc0) === 0xfec0) return false; // fec0::/10 site-local (deprecated)
  if ((g[0] & 0xff00) === 0xff00) return false; // multicast
  if (g[0] === 0x0064 && g[1] === 0xff9b) return false; // NAT64
  if (g[0] === 0x2002) return false; // 6to4
  if (g[0] === 0x2001 && (g[1] === 0x0db8 || g[1] === 0)) return false; // documentation, Teredo
  if (g[0] === 0x0100 && g[1] === 0 && g[2] === 0 && g[3] === 0) return false; // discard
  return (g[0] & 0xe000) === 0x2000; // only global unicast 2000::/3
}

/** Resolves a hostname and rejects if ANY returned address is non-public. Checked at connect time. */
function guardedLookup(
  hostname: string,
  options: dns.LookupOptions,
  callback: (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void,
) {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    const list = addresses as dns.LookupAddress[];
    if (list.length === 0 || !list.every((a) => isPublicIp(a.address))) {
      const e: NodeJS.ErrnoException = new Error(`Blocked non-public address for ${hostname}`);
      e.code = "ESSRF";
      return callback(e, "", 4);
    }
    if (options.all) return callback(null, list);
    callback(null, list[0].address, list[0].family);
  });
}

const agent = new Agent({
  connect: { lookup: guardedLookup as never, timeout: 5000 },
  headersTimeout: 6000,
  bodyTimeout: 6000,
});

export interface SafeResponse {
  status: number;
  finalUrl: string;
}

/**
 * Fetches only public https URLs. Every hop (including redirects) is re-validated and the
 * socket address is checked at connect time, which also defeats DNS rebinding.
 * The body is never read.
 */
export async function safeFetch(
  rawUrl: string,
  opts: { method?: "HEAD" | "GET"; timeoutMs?: number; maxRedirects?: number } = {},
): Promise<SafeResponse> {
  const { method = "HEAD", timeoutMs = 6000, maxRedirects = 3 } = opts;
  const start = normalizeUrl(rawUrl);
  if (!start) throw new Error("URL rejected");
  let current: string = start;
  const signal = AbortSignal.timeout(timeoutMs);

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await undiciFetch(current, {
      method,
      redirect: "manual",
      signal,
      dispatcher: agent,
      headers: { "user-agent": "Mozilla/5.0 (compatible; LinkHubLinkCheck/0.1)", accept: "*/*" },
    });
    void res.body?.cancel().catch(() => {});
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      const next: string | null = loc ? normalizeUrl(new URL(loc, current).toString()) : null;
      if (!next) throw new Error("Redirect rejected");
      current = next;
      continue;
    }
    return { status: res.status, finalUrl: current };
  }
  throw new Error("Too many redirects");
}

/**
 * Downloads a small public https resource into memory with the same SSRF protections as safeFetch.
 * Aborts as soon as the body exceeds `maxBytes`. Returns null on any non-200 outcome.
 */
export async function safeFetchBuffer(
  rawUrl: string,
  opts: { maxBytes: number; timeoutMs?: number; maxRedirects?: number },
): Promise<Uint8Array | null> {
  const { maxBytes, timeoutMs = 10000, maxRedirects = 3 } = opts;
  const start = normalizeUrl(rawUrl);
  if (!start) return null;
  let current: string = start;
  const signal = AbortSignal.timeout(timeoutMs);

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await undiciFetch(current, {
      method: "GET", redirect: "manual", signal, dispatcher: agent,
      headers: { "user-agent": "Mozilla/5.0 (compatible; LinkHubImageImport/0.1)", accept: "image/*" },
    });
    if (res.status >= 300 && res.status < 400) {
      void res.body?.cancel().catch(() => {});
      const loc = res.headers.get("location");
      const next: string | null = loc ? normalizeUrl(new URL(loc, current).toString()) : null;
      if (!next) return null;
      current = next;
      continue;
    }
    if (res.status !== 200 || !res.body) {
      void res.body?.cancel().catch(() => {});
      return null;
    }
    const declared = Number(res.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > maxBytes) {
      void res.body.cancel().catch(() => {});
      return null;
    }
    const chunks: Uint8Array[] = [];
    let total = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        void reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
    const out = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) { out.set(c, off); off += c.byteLength; }
    return out;
  }
  return null;
}
