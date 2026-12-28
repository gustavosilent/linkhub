// Applies db/migrations/*.sql once each, then (if APP_DB_PASSWORD is set) lets the app role log in.
// Run with the OWNER connection (unpooled): DATABASE_URL_UNPOOLED or MIGRATION_DATABASE_URL.
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const url = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
if (!url) throw new Error("Set MIGRATION_DATABASE_URL or DATABASE_URL_UNPOOLED");
const dir = new URL("../db/migrations/", import.meta.url);

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query("select pg_advisory_lock(727274)");
  await client.query("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
  const done = new Set((await client.query("select name from schema_migrations")).rows.map((r) => r.name));
  for (const name of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    await client.query("begin");
    try {
      await client.query(await readFile(new URL(name, dir), "utf8"));
      await client.query("insert into schema_migrations (name) values ($1)", [name]);
      await client.query("commit");
      console.log(`applied ${name}`);
    } catch (e) {
      await client.query("rollback");
      throw e;
    }
  }
  if (process.env.APP_DB_PASSWORD) {
    await client.query(`alter role linkhub_app login password ${client.escapeLiteral(process.env.APP_DB_PASSWORD)}`);
    console.log("linkhub_app can log in");
  }
} finally {
  await client.end();
}
