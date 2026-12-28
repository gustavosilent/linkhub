import "server-only";
import { getPool } from "@/lib/db";
import { nextMonthStart, nextQuotaReset } from "@/lib/quota-time";

// 90% of Resend's free plan: 100 emails per UTC day and 3,000 per month.
export const DAILY_MAIL_LIMIT = 90;
export const MONTHLY_MAIL_LIMIT = 2700;
/** Unknown addresses may use the whole day. Lower this to keep a share reserved for existing owners. */
export const DAILY_SIGNUP_LIMIT = DAILY_MAIL_LIMIT;

// Resend does not document when the free monthly quota resets, so we count calendar months (UTC).
const MONTH_TOTAL = `(select coalesce(sum(total), 0) from mail_usage
  where day >= date_trunc('month', now() at time zone 'utc')::date)`;

export class MailQuotaError extends Error {
  constructor(readonly scope: "daily" | "monthly" = "daily") {
    super(`${scope} email limit reached`);
    this.name = "MailQuotaError";
  }
}

/** Whether today's budget is used up, for the notice on the sign-in page. Global: says nothing about any address. */
export async function quotaState() {
  const { rows: [r] } = await getPool().query<{ total: number; signups: number; month: number }>(
    `select coalesce(max(total), 0)::int as total, coalesce(max(signups), 0)::int as signups, ${MONTH_TOTAL}::int as month
       from mail_usage where day = (now() at time zone 'utc')::date`);
  const monthFull = (r?.month ?? 0) >= MONTHLY_MAIL_LIMIT;
  return {
    monthFull,
    allFull: (r?.total ?? 0) >= DAILY_MAIL_LIMIT,
    signupsFull: (r?.signups ?? 0) >= DAILY_SIGNUP_LIMIT,
    resetsAt: monthFull ? nextMonthStart(Date.now()) : nextQuotaReset(Date.now()),
  };
}

/** Resend says today's quota is gone (e.g. used outside this app): show the countdown until it resets. */
export async function markDayFull(): Promise<void> {
  await getPool().query("update mail_usage set total = greatest(total, $1) where day = (now() at time zone 'utc')::date", [DAILY_MAIL_LIMIT]);
}

/** Atomically takes one of today's (UTC) email slots, or throws MailQuotaError. */
export async function takeMailSlot(email: string): Promise<void> {
  const pool = getPool();
  const known = (await pool.query('select 1 from "user" where email = $1', [email])).rows.length > 0;
  const { rows: [month] } = await pool.query<{ n: number }>(`select ${MONTH_TOTAL}::int as n`);
  if (month.n >= MONTHLY_MAIL_LIMIT) throw new MailQuotaError("monthly");
  const { rows } = await pool.query(
    `insert into mail_usage as m (day, total, signups) values ((now() at time zone 'utc')::date, 1, $1)
     on conflict (day) do update set total = m.total + 1, signups = m.signups + $1
       where m.total < $2 and m.signups + $1 <= $3
     returning total`,
    [known ? 0 : 1, DAILY_MAIL_LIMIT, DAILY_SIGNUP_LIMIT],
  );
  if (rows.length === 0) throw new MailQuotaError();
  // Short-lived security records are cleared as part of normal use (the privacy page says so).
  await pool.query("delete from auth_throttle where reset_at < now() - interval '1 day'");
  await pool.query('delete from "rateLimit" where "lastRequest" < $1', [Date.now() - 86_400_000]);
}
