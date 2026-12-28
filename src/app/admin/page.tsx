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
import { Logo } from "@/components/Logo";
import { SubmitButton } from "@/components/SubmitButton";
import { isAdmin } from "@/lib/admin";
import { MIN_ADMIN_PASSWORD, usablePassword } from "@/lib/admin-token";
import { asAdmin } from "@/lib/db";
import { DAILY_MAIL_LIMIT, MONTHLY_MAIL_LIMIT } from "@/lib/mail-quota";
import { nextMonthStart, nextQuotaReset } from "@/lib/quota-time";
import { adminSignIn, adminSignOut } from "./actions";

export const metadata: Metadata = {
  title: "ADMIN — LINKHUB",
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  password: "WRONG PASSWORD.",
  wait: "TOO MANY ATTEMPTS. TRY LATER.",
};

function Login({ error }: { error: string | null }) {
  const configured = usablePassword(process.env.ADMIN_PASSWORD);
  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 py-16">
      <div className="flex flex-col gap-3">
        <Logo href="/" context="ADMIN" />
        <h1 className="poster text-5xl">
          ADMIN<span className="text-[#FF2A1F]">.</span>
        </h1>
      </div>

      <form action={adminSignIn} className="frame flex flex-col gap-5 p-6">
        <label htmlFor="password" className="label">
          PASSWORD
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
          <p role="alert" className="border border-[#FF2A1F] bg-[#FF2A1F]/10 p-3 font-mono text-xs text-[#F4F2EE]">
            ADMIN OFF: SET ADMIN_PASSWORD (≥ {MIN_ADMIN_PASSWORD} CHARS).
          </p>
        )}
        {error && (
          <p role="alert" className="border border-[#FF2A1F] bg-[#FF2A1F]/10 px-3 py-2 font-mono text-xs text-[#FF2A1F]">
            {error}
          </p>
        )}
        <SubmitButton className="btn btn-primary w-full py-3" pendingText="CHECKING…">
          <span className="dot-red" aria-hidden="true" /> ENTER →
        </SubmitButton>
      </form>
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
    <div className="flex min-h-dvh flex-1 flex-col bg-[#080808] text-[#F4F2EE]">
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-10 sm:px-8">
        <Suspense fallback={<div className="h-32 border border-[var(--line)] bg-[var(--surface)]" aria-busy="true" />}>
          <Admin searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
