import { Icon } from "@/components/Icon";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { deleteAccount } from "./actions";

export const metadata = { title: "Account · LinkHub" };

export default async function Account({ searchParams }: PageProps<"/dashboard/account">) {
  const sp = await searchParams;
  const { user } = await requireUser();

  const summary = await asUser(user.id, async (db) => {
    const { rows: [r] } = await db.query<{ hubs: number; links: number; photos: number }>(
      `select
         (select count(*)::int from pages where owner_id = $1) as hubs,
         (select count(*)::int from links l join pages p on p.id = l.page_id where p.owner_id = $1) as links,
         (select count(*)::int from photos f join pages p on p.id = f.page_id where p.owner_id = $1) as photos`,
      [user.id],
    );
    return r;
  });

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-1.5">
        <h1 className="heading text-3xl font-extrabold">Account</h1>
        <p className="muted">Your sign-in identity and stored hub data.</p>
      </div>

      <section className="card flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
              <Icon name="mail" size={22} />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">Signed in email</p>
              <p className="font-mono text-sm font-semibold sm:text-base">{user.email}</p>
            </div>
          </div>
          <span className="chip bg-[var(--teal-soft)] text-[var(--teal)]">
            <Icon name="shield" size={12} /> Passwordless email link
          </span>
        </div>

        <dl className="grid grid-cols-3 gap-3 border-t border-[var(--border)] pt-5">
          <div className="rounded-xl bg-[var(--bg)] p-3">
            <dt className="text-xs font-medium text-[var(--ink-muted)]">Hubs &amp; pages</dt>
            <dd className="mt-0.5 font-mono text-2xl font-bold tabular-nums">{summary.hubs}</dd>
          </div>
          <div className="rounded-xl bg-[var(--bg)] p-3">
            <dt className="text-xs font-medium text-[var(--ink-muted)]">Links</dt>
            <dd className="mt-0.5 font-mono text-2xl font-bold tabular-nums">{summary.links}</dd>
          </div>
          <div className="rounded-xl bg-[var(--bg)] p-3">
            <dt className="text-xs font-medium text-[var(--ink-muted)]">Photos</dt>
            <dd className="mt-0.5 font-mono text-2xl font-bold tabular-nums">{summary.photos}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-2xl border border-red-300/60 bg-[var(--danger-soft)]/35 p-5 sm:p-6">
        <form action={deleteAccount} className="flex max-w-md flex-col gap-3">
          <h2 className="heading flex items-center gap-2 text-lg font-bold text-[var(--danger)]">
            <Icon name="alert" size={18} /> Danger zone — delete account
          </h2>
          <p className="text-sm text-[var(--ink-muted)]">
            This permanently removes your account, hubs, links, uploaded photos, and click counts. It cannot be undone.
          </p>
          <label htmlFor="confirm" className="label mt-1">
            Type DELETE in capitals to confirm
            <input id="confirm" name="confirm" required autoComplete="off" placeholder="DELETE" className="input font-mono" />
          </label>
          {sp.error && (
            <p role="alert" className="text-sm font-medium text-[var(--danger)]">
              Type DELETE exactly, in capitals.
            </p>
          )}
          <SubmitButton className="btn btn-danger mt-1 self-start" pendingText="Deleting account…">
            Delete my account
          </SubmitButton>
        </form>
      </section>
    </div>
  );
}
