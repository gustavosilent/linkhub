import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { Pool, type PoolClient, type PoolConfig } from "pg";
import { required } from "@/lib/env";

let pool: Pool | undefined;

/**
 * Connects as the restricted `linkhub_app` role, never as the Neon owner (which bypasses RLS).
 * On Vercel the host comes from the Neon integration, so each preview hits its own database branch.
 * DATABASE_APP_URL overrides everything (local development and tests).
 */
function config(): PoolConfig {
  if (process.env.DATABASE_APP_URL) return { connectionString: process.env.DATABASE_APP_URL };
  return {
    host: required("PGHOST"),
    database: required("PGDATABASE"),
    user: "linkhub_app",
    password: required("APP_DB_PASSWORD"),
    ssl: { rejectUnauthorized: true },
  };
}

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ ...config(), max: 10, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10_000 });
    attachDatabasePool(pool);
  }
  return pool;
}

export type Db = Pick<PoolClient, "query">;

/** One transaction under a least-privilege role. SET LOCAL ends with the transaction, so pooled connections stay clean. */
async function withRole<T>(role: "app_anon" | "app_user" | "app_click_writer" | "app_admin", userId: string | null, fn: (db: Db) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  let broken = false;
  try {
    await client.query("begin");
    await client.query(`set local role ${role}`);
    await client.query("select set_config('app.user_id', $1, true)", [userId ?? ""]);
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (e) {
    await client.query("rollback").catch(() => { broken = true; });
    throw e;
  } finally {
    client.release(broken);
  }
}

/** Signed-in owner: RLS limits writes to their own rows. */
export const asUser = <T>(userId: string, fn: (db: Db) => Promise<T>) => withRole("app_user", userId, fn);
/** Anonymous visitor: published pages and visible links only. Safe inside `use cache`. */
export const asAnon = <T>(fn: (db: Db) => Promise<T>) => withRole("app_anon", null, fn);
/** Moderator: reads everything, changes only takedowns and suspensions. Call requireAdmin() first. */
export const asAdmin = <T>(fn: (db: Db) => Promise<T>) => withRole("app_admin", null, fn);
/** May only insert clicks. */
export const asClickWriter = <T>(fn: (db: Db) => Promise<T>) => withRole("app_click_writer", null, fn);
