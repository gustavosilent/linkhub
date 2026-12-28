import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { deleteAccount } from "./actions";

export const metadata = { title: "Account" };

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
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        <p className="kicker">
          <span className="text-[#FF2A1F]">03</span> / ACCOUNT
        </p>
        <h1 className="heading break-all text-2xl sm:text-4xl">
          {user.email}
        </h1>
        <p className="kicker">PASSWORDLESS EMAIL LOGIN</p>
      </div>

      <dl className="grid grid-cols-3 border border-[var(--line)]">
        {[
          ["HUBS", summary.hubs],
          ["LINKS", summary.links],
          ["PHOTOS", summary.photos],
        ].map(([label, val], i) => (
          <div key={label} className={`bg-[var(--surface)] p-5 ${i < 2 ? "border-r border-[var(--line)]" : ""}`}>
            <dt className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">{label}</dt>
            <dd className="mt-2 font-display text-4xl font-black tabular-nums">{val}</dd>
          </div>
        ))}
      </dl>

      <section className="border border-[#FF2A1F]/70 bg-[#FF2A1F]/5 p-6">
        <form action={deleteAccount} className="flex max-w-md flex-col gap-4">
          <h2 className="kicker font-bold text-[#FF2A1F]">DELETE ACCOUNT</h2>
          <p className="font-mono text-xs text-[var(--ink-muted)]">
            Permanently deletes your hubs, links, photos, and clicks. Irreversible.
          </p>
          <label htmlFor="confirm" className="label">
            TYPE DELETE TO CONFIRM
            <input id="confirm" name="confirm" required autoComplete="off" placeholder="DELETE" className="input" />
          </label>
          {sp.error && <p role="alert" className="font-mono text-xs text-[#FF2A1F]">TYPE DELETE IN CAPITALS.</p>}
          <SubmitButton className="btn btn-danger self-start" pendingText="DELETING…">
            DELETE ACCOUNT
          </SubmitButton>
        </form>
      </section>
    </div>
  );
}
