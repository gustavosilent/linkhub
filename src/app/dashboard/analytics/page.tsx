import { requireUser } from "@/lib/auth";
import { asUser } from "@/lib/db";

export const metadata = { title: "Clicks · LinkHub" };

interface Stat { page_id: string; link_id: string; day: string; clicks: number }

export default async function Analytics() {
  const { user } = await requireUser();
  const { pages, rows, links } = await asUser(user.id, async (db) => {
    const { rows: pages } = await db.query<{ id: string; title: string }>("select id, title from pages where owner_id = $1", [user.id]);
    const { rows } = await db.query<Stat>("select page_id, link_id, day::text as day, clicks::int as clicks from click_stats(30)");
    // RLS also exposes OTHER people's published links, so scope explicitly to the caller's pages.
    const { rows: links } = await db.query<{ id: string; label: string; page_id: string }>(
      "select id, label, page_id from links where page_id = any($1::uuid[])", [pages.map((p) => p.id)]);
    return { pages, rows, links };
  });
  const pageTitle = new Map(pages.map((p) => [p.id, p.title]));
  const linkInfo = new Map(links.map((l) => [l.id, l]));

  const total = rows.reduce((n, r) => n + Number(r.clicks), 0);
  const byLink = new Map<string, number>();
  const byDay = new Map<string, number>();
  for (const r of rows) {
    byLink.set(r.link_id, (byLink.get(r.link_id) ?? 0) + Number(r.clicks));
    byDay.set(r.day, (byDay.get(r.day) ?? 0) + Number(r.clicks));
  }
  const top = [...byLink].sort((a, b) => b[1] - a[1]).slice(0, 20);
  const days = [...byDay].sort((a, b) => a[0].localeCompare(b[0]));
  const max = Math.max(1, ...days.map((d) => d[1]));

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold">Clicks</h1>
        <p className="text-sm text-zinc-500">Last 30 days · {total} clicks · no IP addresses or cookies are stored</p>
      </div>
      <section aria-label="Clicks per day" className="card flex h-40 items-end gap-1 p-4">
        {days.length === 0 && <p className="text-sm text-zinc-500">No clicks yet.</p>}
        {days.map(([day, n]) => (
          <div key={day} title={`${day}: ${n}`} className="flex-1 rounded-t bg-violet-500" style={{ height: `${(n / max) * 100}%`, minHeight: 2 }} />
        ))}
      </section>
      <section className="card p-4">
        <h2 className="mb-2 text-lg font-bold">Top links</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-zinc-500"><tr><th className="py-1">Link</th><th>Page</th><th className="text-right">Clicks</th></tr></thead>
          <tbody>
            {top.map(([id, n]) => {
              const l = linkInfo.get(id);
              return (
                <tr key={id} className="border-t border-zinc-200 dark:border-zinc-800">
                  <td className="py-2">{l?.label ?? "(deleted link)"}</td>
                  <td>{l ? pageTitle.get(l.page_id) ?? "" : ""}</td>
                  <td className="text-right tabular-nums">{n}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
