import type { Metadata } from "next";
import { Suspense } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { isAdmin } from "@/lib/admin";
import { MIN_ADMIN_PASSWORD, usablePassword } from "@/lib/admin-token";
import { asAdmin } from "@/lib/db";
import { DAILY_MAIL_LIMIT, MONTHLY_MAIL_LIMIT } from "@/lib/mail-quota";
import { adminSignIn, adminSignOut, setRemoved, setSuspended } from "./actions";

export const metadata: Metadata = { title: "Admin · LinkHub", robots: { index: false, follow: false } };

const btn = "btn btn-secondary px-3 py-1 text-xs";
const ERRORS: Record<string, string> = { password: "Wrong password.", wait: "Too many attempts. Try again later." };

interface UserRow { id: string; email: string; joined: string; suspended: boolean; pages: number; clicks: number }
interface PageRow { id: string; path: string; title: string; email: string; published: boolean; removed: boolean; clicks: number }
interface LinkRow { id: string; page_id: string; label: string; url: string; hidden: boolean; removed: boolean; clicks: number }
interface PhotoRow { id: string; page_id: string; url: string; caption: string | null; removed: boolean }

function Login({ error }: { error: string | null }) {
  return (
    <form action={adminSignIn} className="mx-auto flex w-full max-w-sm flex-col gap-3 py-16">
      <h1 className="text-2xl font-semibold">Admin</h1>
      <label htmlFor="password" className="text-sm font-medium">Password</label>
      <input id="password" name="password" type="password" required autoComplete="current-password"
        className="input" />
      {!usablePassword(process.env.ADMIN_PASSWORD) && (
        <p role="alert" className="text-sm text-amber-700">Admin is switched off: set ADMIN_PASSWORD to at least {MIN_ADMIN_PASSWORD} characters and redeploy.</p>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <SubmitButton className="btn btn-primary" pendingText="Checking…">Sign in</SubmitButton>
    </form>
  );
}

async function Admin({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const sp = await searchParams;
  if (!(await isAdmin())) return <Login error={typeof sp.error === "string" ? ERRORS[sp.error] ?? null : null} />;

  const { users, pages, links, photos, mail } = await asAdmin(async (db) => ({
    users: (await db.query<UserRow>(
      `select u.id, u.email, to_char(u."createdAt", 'YYYY-MM-DD') as joined, app.is_suspended(u.id) as suspended,
              (select count(*)::int from pages p where p.owner_id = u.id) as pages,
              (select count(*)::int from clicks c join pages p on p.id = c.page_id where p.owner_id = u.id) as clicks
         from "user" u order by u."createdAt" desc limit 200`)).rows,
    pages: (await db.query<PageRow>(
      `select p.id, coalesce(parent.slug || '/', '') || p.slug as path, p.title, u.email, p.published, p.removed_at is not null as removed,
              (select count(*)::int from clicks c where c.page_id = p.id) as clicks
         from pages p join "user" u on u.id = p.owner_id left join pages parent on parent.id = p.parent_id
        order by p.created_at desc limit 200`)).rows,
    links: (await db.query<LinkRow>(
      `select l.id, l.page_id, l.label, l.url, l.hidden, l.removed_at is not null as removed,
              (select count(*)::int from clicks c where c.link_id = l.id) as clicks
         from links l order by l.position, l.created_at limit 5000`)).rows,
    photos: (await db.query<PhotoRow>(
      "select id, page_id, url, caption, removed_at is not null as removed from photos order by position, created_at limit 5000")).rows,
    mail: (await db.query<{ total: number; signups: number; month: number }>(
      `select coalesce(sum(total) filter (where day = (now() at time zone 'utc')::date), 0)::int as total,
              coalesce(sum(signups) filter (where day = (now() at time zone 'utc')::date), 0)::int as signups,
              coalesce(sum(total), 0)::int as month
         from mail_usage where day >= date_trunc('month', now() at time zone 'utc')::date`)).rows[0],
  }));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Admin</h1>
        <form action={adminSignOut}><button className={btn}>Sign out</button></form>
      </div>
      <p className="text-sm">
        Emails today: <strong>{mail.total} / {DAILY_MAIL_LIMIT}</strong> ({mail.signups} to new addresses) · this month {mail.month} / {MONTHLY_MAIL_LIMIT} ·{" "}
        {users.length} users · {pages.length} pages · {links.length} links · {pages.reduce((n, p) => n + p.clicks, 0)} clicks
      </p>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Users</h2>
        {users.map((u) => (
          <div key={u.id} className="flex items-center gap-3 rounded-xl border border-zinc-200 p-3 text-sm dark:border-zinc-800">
            <span className="min-w-0 flex-1 truncate">{u.email}{u.suspended && <strong className="ml-2 text-red-600">suspended</strong>}
              <span className="ml-2 text-zinc-500">joined {u.joined} · {u.pages} pages · {u.clicks} clicks</span></span>
            <form action={setSuspended.bind(null, u.id, !u.suspended)}><button className={btn}>{u.suspended ? "Restore" : "Suspend"}</button></form>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Pages, links and photos</h2>
        {pages.map((p) => (
          <details key={p.id} className="rounded-xl border border-zinc-200 p-3 text-sm dark:border-zinc-800">
            <summary className="cursor-pointer">
              <strong>/{p.path}</strong> {p.title} <span className="text-zinc-500">· {p.email} · {p.published ? "published" : "draft"} · {p.clicks} clicks</span>
              {p.removed && <strong className="ml-2 text-red-600">removed</strong>}
            </summary>
            <div className="mt-3 flex flex-col gap-2">
              <form action={setRemoved.bind(null, "page", p.id, !p.removed)}><button className={btn}>{p.removed ? "Restore page" : "Remove page"}</button></form>
              {links.filter((l) => l.page_id === p.id).map((l) => (
                <div key={l.id} className="flex items-center gap-3 border-t border-zinc-200 pt-2 dark:border-zinc-800">
                  <span className="min-w-0 flex-1">
                    {l.label} <span className="text-zinc-500">· {l.clicks} clicks{l.hidden ? " · hidden" : ""}</span>
                    {l.removed && <strong className="ml-2 text-red-600">removed</strong>}
                    <span className="block truncate text-xs text-zinc-500">{l.url}</span>
                  </span>
                  <form action={setRemoved.bind(null, "link", l.id, !l.removed)}><button className={btn}>{l.removed ? "Restore" : "Remove"}</button></form>
                </div>
              ))}
              {photos.some((f) => f.page_id === p.id) && (
                <ul className="flex flex-wrap gap-3 border-t border-zinc-200 pt-2 dark:border-zinc-800">
                  {photos.filter((f) => f.page_id === p.id).map((f) => (
                    <li key={f.id} className="flex w-28 flex-col gap-1">
                      {/* eslint-disable-next-line @next/next/no-img-element -- own storage URL, moderation preview */}
                      <a href={f.url} target="_blank" rel="noopener noreferrer"><img src={f.url} alt={f.caption ?? "Photo"} loading="lazy" className={`aspect-square w-28 rounded-lg object-cover ${f.removed ? "opacity-40" : ""}`} /></a>
                      <form action={setRemoved.bind(null, "photo", f.id, !f.removed)}><button className={btn}>{f.removed ? "Restore" : "Remove"}</button></form>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-8">
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
        <Admin searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
