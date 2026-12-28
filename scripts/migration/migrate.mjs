// Copies Supabase data and images into Neon + Vercel Blob in one transaction, then verifies it.
// node --env-file=.env.migration.local scripts/migration/migrate.mjs [--dry-run] [--reset] [--verify]
// --verify writes nothing: it compares what is already in Neon and Blob with Supabase.
import { readFileSync } from "node:fs";
import { put } from "@vercel/blob";
import pg from "pg";

const dryRun = process.argv.includes("--dry-run");
const reset = process.argv.includes("--reset");
const verifyOnly = process.argv.includes("--verify");
const need = (n) => process.env[n] || (() => { throw new Error(`Missing ${n}`); })();

// Same normalisation as backup.sh: a session connection, without ORM-only parameters.
const sourceUrl = new URL(need("SUPABASE_DB_URL"));
for (const p of ["pgbouncer", "connection_limit"]) sourceUrl.searchParams.delete(p);
if (sourceUrl.hostname.endsWith(".pooler.supabase.com") && sourceUrl.port === "6543") sourceUrl.port = "5432";

// Never send the password or the data unencrypted. Supabase signs its database certificate with its own CA:
// download it and point SUPABASE_CA_CERT at it.
let ssl;
if (/\.supabase\.(com|co)$/.test(sourceUrl.hostname)) {
  ssl = { ca: readFileSync(need("SUPABASE_CA_CERT"), "utf8"), rejectUnauthorized: true };
  sourceUrl.searchParams.delete("sslmode"); // a URL sslmode would override the settings above
}
const source = new pg.Client({ connectionString: sourceUrl.href, ssl });
const target = new pg.Client({ connectionString: need("TARGET_DATABASE_URL") });
const supabaseUrl = need("SUPABASE_URL").replace(/\/$/, "");
const OLD_PREFIX = `${supabaseUrl}/storage/v1/object/public/page-images/`;

const PAGE_COLS = ["id", "owner_id", "parent_id", "slug", "title", "bio", "artwork_url", "mbid", "published", "created_at", "updated_at", "background_url", "profile_url"];
const IMAGE_COLS = ["background_url", "profile_url"];
const LINK_COLS = ["id", "page_id", "label", "url", "platform", "position", "source", "hidden", "created_at", "featured"];
const CLICK_COLS = ["id", "link_id", "page_id", "ts", "country", "referrer_host", "device"];

// Everything travels as text so timestamps keep full precision.
const read = async (client, table, cols, order = "id") =>
  (await client.query(`select ${cols.map((c) => `${c}::text as ${c}`).join(", ")} from ${table} order by ${order}`)).rows;

async function insert(table, cols, rows, extra = "") {
  for (const row of rows) {
    await target.query(
      `insert into ${table} (${cols.join(", ")}) ${extra} values (${cols.map((_, i) => `$${i + 1}`).join(", ")})`,
      cols.map((c) => row[c]),
    );
  }
}

/** Uploads one referenced image to Blob (same user folder) and returns the new URL. */
async function moveImage(oldUrl) {
  if (!oldUrl.startsWith(OLD_PREFIX)) throw new Error("unexpected background_url (not in our bucket)");
  const path = oldUrl.slice(OLD_PREFIX.length);
  if (dryRun) return `https://${need("BLOB_PUBLIC_HOST")}/page-images/${path}`;
  const res = await fetch(oldUrl);
  if (!res.ok) throw new Error(`could not download an image (HTTP ${res.status})`);
  const bytes = Buffer.from(await res.arrayBuffer());
  const { url } = await put(`page-images/${path}`, bytes, {
    access: "public", addRandomSuffix: false, allowOverwrite: true,
    contentType: res.headers.get("content-type") ?? undefined, cacheControlMaxAge: 31536000,
  });
  if (new URL(url).hostname !== need("BLOB_PUBLIC_HOST")) throw new Error("BLOB_PUBLIC_HOST does not match the Blob store");
  const copy = await fetch(url);
  if (!copy.ok || !Buffer.from(await copy.arrayBuffer()).equals(bytes)) throw new Error("uploaded image does not match the original");
  return url;
}

async function fingerprint(client, query) {
  const { rows: [r] } = await client.query(
    `select count(*)::int as n, md5(coalesce(string_agg(t::text, '|' order by t::text), '')) as sum from (${query}) t`);
  return `${r.n} rows ${r.sum}`;
}

await source.connect();
await target.connect();
try {
  for (const c of [source, target]) await c.query("set timezone = 'UTC'; set datestyle = 'ISO'");
  await source.query("begin transaction isolation level repeatable read read only");
  await target.query(verifyOnly ? "begin transaction isolation level repeatable read read only" : "begin");
  await assertSchemaCovered();
  if (!verifyOnly) await copy();
  await verify();
  if (verifyOnly) await verifyImages();
  await target.query(dryRun || verifyOnly ? "rollback" : "commit");
  console.log(verifyOnly ? "NEON MATCHES SUPABASE (nothing was written)" : dryRun ? "DRY RUN: nothing was written" : "MIGRATION COMMITTED");
} catch (e) {
  await target.query("rollback").catch(() => {});
  console.error(verifyOnly ? "VERIFICATION FAILED:" : "MIGRATION ABORTED (target unchanged):", e.message);
  process.exitCode = 1;
} finally {
  await source.end();
  await target.end();
}

/** Fails if Supabase has a table or column this script does not copy (that is how data gets silently left behind). */
async function assertSchemaCovered() {
  const known = { pages: PAGE_COLS, links: LINK_COLS, clicks: CLICK_COLS };
  const { rows } = await source.query(
    "select table_name as t, column_name as c from information_schema.columns where table_schema = 'public'");
  const unknown = rows.filter((r) => !known[r.t]?.includes(r.c)).map((r) => `${r.t}.${r.c}`);
  if (unknown.length) throw new Error(`Supabase has data this script does not copy: ${unknown.join(", ")}`);
}

async function copy() {
  const { rows: [existing] } = await target.query('select (select count(*) from "user") + (select count(*) from pages) as n');
  if (Number(existing.n) > 0 && !reset) throw new Error("target is not empty; re-run with --reset to replace its data");
  if (reset) await target.query('truncate "user", "session", "account", "verification", "rateLimit", auth_throttle, pages, links, clicks cascade');

  const { rows: users } = await source.query(
    `select id::text, lower(email) as email, (email_confirmed_at is not null)::text as verified, created_at::text
       from auth.users where email is not null and deleted_at is null`);
  for (const u of users) {
    await target.query(
      'insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1, \'\', $2, $3, $4, $4)',
      [u.id, u.email, u.verified, u.created_at]);
  }

  // Parents first; images are uploaded before the insert so updated_at is never touched by a rewrite.
  const pages = await read(source, "public.pages", PAGE_COLS, "parent_id is not null, created_at");
  let images = 0;
  for (const p of pages) {
    for (const col of IMAGE_COLS) if (p[col]) { p[col] = await moveImage(p[col]); images++; }
    await insert("pages", PAGE_COLS, [p]);
  }
  const links = await read(source, "public.links", LINK_COLS);
  await insert("links", LINK_COLS, links);
  const clicks = await read(source, "public.clicks", CLICK_COLS);
  await insert("clicks", CLICK_COLS, clicks, "overriding system value");
  await target.query("select setval(pg_get_serial_sequence('clicks', 'id'), greatest((select max(id) from clicks), 1), (select count(*) from clicks) > 0)");
  console.log(`images ${dryRun ? "to move" : "moved and verified"}: ${images}`);
}

async function verify() {
  const checks = [
    ["users",
      "select id, lower(email), email_confirmed_at is not null, created_at from auth.users where email is not null and deleted_at is null",
      'select id, email, "emailVerified", "createdAt" from "user"'],
    ...[["pages", PAGE_COLS.filter((c) => !IMAGE_COLS.includes(c))], ["links", LINK_COLS], ["clicks", CLICK_COLS]]
      .map(([t, cols]) => [t, `select ${cols.join(", ")} from public.${t}`, `select ${cols.join(", ")} from public.${t}`]),
  ];
  for (const [name, from, to] of checks) {
    const [a, b] = [await fingerprint(source, from), await fingerprint(target, to)];
    if (a !== b) throw new Error(`verification failed for ${name}: source ${a}, target ${b}`);
    console.log(`verified ${name}: ${a.split(" ")[0]} rows`);
  }
}

/** Every Supabase image must be in Neon under its new URL, and download from Blob byte for byte. */
async function verifyImages() {
  const q = `select id::text, ${IMAGE_COLS.join(", ")} from public.pages order by id`;
  const after = new Map((await target.query(q)).rows.map((r) => [r.id, r]));
  let n = 0;
  for (const p of (await source.query(q)).rows) {
    for (const col of IMAGE_COLS) {
      const url = after.get(p.id)?.[col] ?? null;
      if (!p[col]) {
        if (url) throw new Error(`Neon has a ${col} that Supabase does not`);
        continue;
      }
      if (url !== `https://${need("BLOB_PUBLIC_HOST")}/page-images/${p[col].slice(OLD_PREFIX.length)}`) {
        throw new Error(`a page has an unexpected ${col} in Neon`);
      }
      const [a, b] = await Promise.all([p[col], url].map(async (u) => {
        const res = await fetch(u);
        if (!res.ok) throw new Error(`an image does not download (HTTP ${res.status})`);
        return Buffer.from(await res.arrayBuffer());
      }));
      if (!a.equals(b)) throw new Error("an image differs from the original");
      n++;
    }
  }
  console.log(`verified images: ${n} readable and identical`);
}
