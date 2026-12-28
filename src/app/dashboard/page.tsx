import Link from "next/link";
import { Icon } from "@/components/Icon";
import { requireUser } from "@/lib/auth";
import { asUser } from "@/lib/db";

export const metadata = { title: "My pages · LinkHub" };

interface Row { id: string; slug: string; title: string; published: boolean; parent_id: string | null; profile_url: string | null; links: number }

export default async function Dashboard() {
  const { user } = await requireUser();
  const pages = await asUser(user.id, async (db) => (await db.query<Row>(
    `select id, slug, title, published, parent_id, profile_url, (select count(*)::int from links l where l.page_id = pages.id) as links
       from pages where owner_id = $1 order by created_at desc`, [user.id])).rows);
  const roots = pages.filter((p) => !p.parent_id);
  const inside = (id: string) => pages.filter((p) => p.parent_id === id).length;
  const newPage = <Link href="/dashboard/new" className="btn btn-primary"><Icon name="plus" /> New page</Link>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">My pages</h1>
        {newPage}
      </div>
      {roots.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <Icon name="link" size={32} className="text-violet-600" />
          <p className="font-semibold">Make your first page</p>
          <p className="muted max-w-sm">Collect your sites, profiles, groups and photos behind one address.</p>
          {newPage}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {roots.map((p) => (
            <li key={p.id} className="card flex flex-wrap items-center gap-3 p-4">
              {p.profile_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- own storage URL
                <img src={p.profile_url} alt="" className="size-12 rounded-xl object-cover" />
              ) : <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-xl bg-violet-100 text-lg font-bold text-violet-700 dark:bg-violet-950 dark:text-violet-300">{Array.from(p.title)[0]?.toUpperCase()}</span>}
              <div className="min-w-0 flex-1 basis-40">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  <span className="truncate">{p.title}</span>
                  <span className={`chip ${p.published ? "bg-emerald-100 text-emerald-800" : "bg-zinc-200 text-zinc-700"}`}>{p.published ? "Published" : "Draft"}</span>
                </p>
                <p className="muted truncate">/{p.slug} · {p.links} {p.links === 1 ? "link" : "links"}{inside(p.id) > 0 && ` · ${inside(p.id)} inside`}</p>
              </div>
              <div className="ml-auto flex gap-2">
                {p.published && <a href={`/${p.slug}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">View</a>}
                <Link href={`/dashboard/pages/${p.id}`} className="btn btn-primary"><Icon name="edit" size={15} /> Manage</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
