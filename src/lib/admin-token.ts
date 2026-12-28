import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const MIN_ADMIN_PASSWORD = 16;
export const ADMIN_SESSION_SECONDS = 60 * 60 * 2;

const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
// The password is part of the key, so changing it signs every admin session out.
const sign = (expires: number, secret: string, password: string) => createHmac("sha256", `${secret}\0${password}`).update(String(expires)).digest("hex");

/** Admin is switched off unless a long password is configured. */
export const usablePassword = (p: string | undefined): p is string => Boolean(p && p.length >= MIN_ADMIN_PASSWORD);
export const passwordMatches = (given: string, expected: string) => same(given, expected);

export function issueToken(secret: string, password: string, now = Date.now()): string {
  const expires = Math.floor(now / 1000) + ADMIN_SESSION_SECONDS;
  return `${expires}.${sign(expires, secret, password)}`;
}

export function tokenValid(token: string | undefined, secret: string, password: string, now = Date.now()): boolean {
  const [expires, mac] = (token ?? "").split(".");
  const at = Number(expires);
  return Boolean(mac) && Number.isInteger(at) && at * 1000 > now && same(mac, sign(at, secret, password));
}
