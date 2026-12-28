import type { Metadata } from "next";
import { Suspense } from "react";
import {
  AdminConsole,
  type AdminClickSummary,
  type AdminLinkRow,
  type AdminPageRow,
  type AdminPhotoRow,
  type AdminUserRow,
} from "@/components/AdminConsole";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { SubmitButton } from "@/components/SubmitButton";
import { isAdmin } from "@/lib/admin";
import { MIN_ADMIN_PASSWORD, usablePassword } from "@/lib/admin-token";
import { asAdmin } from "@/lib/db";
import { DAILY_MAIL_LIMIT, MONTHLY_MAIL_LIMIT } from "@/lib/mail-quota";
import { nextMonthStart, nextQuotaReset } from "@/lib/quota-time";
import { adminSignIn, adminSignOut } from "./actions";

export const metadata: Metadata = {
  title: "Admin Console · LinkHub",
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  password: "Wrong password.",
  wait: "Too many attempts. Try again later.",
};

function Login({ error }: { error: string | null }) {
  const configured = usablePassword(process.env.ADMIN_PASSWORD);
  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 py-16">
      <div className="card flex flex-col gap-5 p-6 sm:p-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <Logo href="/" badge="Admin" />
          <span className="flex size-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
            <Icon name="shield" size={22} />
          </span>
          <div>
            <h1 className="heading text-2xl font-extrabold">Admin Console</h1>
            <p className="muted text-xs">Restricted moderation &amp; telemetry access.</p>
          </div>
        </div>

        <form action={adminSignIn} className="flex flex-col gap-3.5">
          <label htmlFor="password" className="label">
            Admin password
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className="input"
            />
          </label>
          {!configured && (
            <p
              role="alert"
              className="rounded-xl border border-[var(--amber)]/35 bg-[var(--amber-soft)] p-3 text-xs text-amber-950 dark:text-amber-100"
            >
              Admin is switched off: set <code className="font-mono font-bold">ADMIN_PASSWORD</code> to at least {MIN_ADMIN_PASSWORD} characters and redeploy.
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-xl border border-red-300/60 bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]">
              {error}
            </p>
          )}
          <SubmitButton className="btn btn-primary w-full py-2.5" pendingText="Checking…">
            <Icon name="lock" size={15} /> Enter Admin Console
          </SubmitButton>
        </form>
      </div>
    </div>
  );
}

async function Admin({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const sp = await searchParams;
  if (!(await isAdmin())) return <Login error={typeof sp.error === "string" ? ERRORS[sp.error] ?? null : null} />;

  const { users, pages, links, photos, mail, clickSummary, serverNowMs } = await asAdmin(async (db) => ({
    users: (
      await db.query<AdminUserRow>(
        `select u.id, u.email, to_char(u."createdAt", 'YYYY-MM-DD') as joined, app.is_suspended(u.id) as suspended,
                (select count(*)::int from pages p where p.owner_id = u.id) as pages,
                (select count(*)::int from clicks c join pages p on p.id = c.page_id where p.owner_id = u.id) as clicks
           from "user" u order by u."createdAt" desc limit 200`,
      )
    ).rows,
    pages: (
      await db.query<AdminPageRow>(
        `select p.id, coalesce(parent.slug || '/', '') || p.slug as path, p.title, u.email, p.published,
                p.removed_at is not null as removed, to_char(p.created_at, 'YYYY-MM-DD') as "createdAt",
                (select count(*)::int from clicks c where c.page_id = p.id) as clicks
           from pages p join "user" u on u.id = p.owner_id left join pages parent on parent.id = p.parent_id
          order by p.created_at desc limit 200`,
      )
    ).rows,
    links: (
      await db.query<AdminLinkRow>(
        `select l.id, l.page_id, l.label, l.url, l.platform, l.section, l.hidden, l.featured,
                l.removed_at is not null as removed,
                (select count(*)::int from clicks c where c.link_id = l.id) as clicks
           from links l order by l.position, l.created_at limit 5000`,
      )
    ).rows,
    photos: (
      await db.query<AdminPhotoRow>(
        "select id, page_id, url, caption, removed_at is not null as removed from photos order by position, created_at limit 5000",
      )
    ).rows,
    mail: (
      await db.query<{ total: number; signups: number; month: number }>(
        `select coalesce(sum(total) filter (where day = (now() at time zone 'utc')::date), 0)::int as total,
                coalesce(sum(signups) filter (where day = (now() at time zone 'utc')::date), 0)::int as signups,
                coalesce(sum(total), 0)::int as month
           from mail_usage where day >= date_trunc('month', now() at time zone 'utc')::date`,
      )
    ).rows[0],
    clickSummary: (
      await db.query<AdminClickSummary>(
        `select
           count(*) filter (where ts >= now() - interval '7 days')::int as "last7d",
           count(*) filter (where ts >= now() - interval '30 days')::int as "last30d"
         from clicks`,
      )
    ).rows[0],
    serverNowMs: Number((await db.query<{ ms: string }>("select (extract(epoch from now()) * 1000)::bigint::text as ms")).rows[0].ms),
  }));

  return (
    <AdminConsole
      users={users}
      pages={pages}
      links={links}
      photos={photos}
      mail={{
        total: mail.total,
        signups: mail.signups,
        month: mail.month,
        dailyLimit: DAILY_MAIL_LIMIT,
        monthlyLimit: MONTHLY_MAIL_LIMIT,
        dailyResetsAt: nextQuotaReset(serverNowMs),
        monthResetsAt: nextMonthStart(serverNowMs),
      }}
      clickSummary={clickSummary}
      signOutAction={adminSignOut}
    />
  );
}

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <div className="bg-studio-glow flex min-h-dvh flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-8 sm:px-8">
        <Suspense
          fallback={
            <div className="flex flex-col gap-4" aria-busy="true">
              <div className="h-10 w-48 animate-pulse rounded-xl bg-[var(--surface-muted)]" />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-24 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />
                ))}
              </div>
            </div>
          }
        >
          <Admin searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
