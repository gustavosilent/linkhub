import "server-only";
import { createHash } from "node:crypto";
import { getPool } from "@/lib/db";

/**
 * Database-backed fixed window, shared by all serverless instances (unlike lib/ratelimit).
 * Returns 0 when allowed, otherwise the seconds to wait. Keys are hashed: no emails or IPs are stored.
 */
export async function throttle(key: string, limit: number, windowSeconds: number): Promise<number> {
  const hashed = createHash("sha256").update(key).digest("hex");
  const { rows } = await getPool().query<{ count: number; wait: number }>(
    `insert into auth_throttle as t (key, count, reset_at)
     values ($1, 1, now() + make_interval(secs => $2))
     on conflict (key) do update set
       count = case when t.reset_at <= now() then 1 else t.count + 1 end,
       reset_at = case when t.reset_at <= now() then excluded.reset_at else t.reset_at end
     returning count, ceil(extract(epoch from reset_at - now()))::int as wait`,
    [hashed, windowSeconds],
  );
  const row = rows[0];
  return row.count <= limit ? 0 : Math.max(1, row.wait);
}
