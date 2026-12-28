import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { asUser } from "@/lib/db";

export const metadata = { title: "Dashboard · LinkHub" };

export default async function Dashboard() {
  const { user } = await requireUser();
  const pages = await asUser(user.id, async (db) => (await db.query<{ id: string; slug: string; title: string; published: boolean; parent_id: string | null }>(
    "select id, slug, title, published, parent_id from pages where owner_id = $1 order by created_at desc", [user.id])).rows);
  const roots = pages.filter((p) => !p.parent_id);
  const releaseCount = (id: string) => pages.filter((p) => p.parent_id === id).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Your pages</h1>
        <Link href="/dashboard/new?type=artist" className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white dark:bg-white dark:text-black">
          New artist page
        </Link>
      </div>
      {roots.length === 0 ? (
        <p className="text-zinc-600 dark:text-zinc-400">No pages yet. Create one by searching for your artist name.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {roots.map((p) => (
            <li key={p.id}>
              <Link href={`/dashboard/pages/${p.id}`} className="flex items-center justify-between rounded-xl border border-zinc-200 px-4 py-3 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900">
                <span>
                  <span className="font-medium">{p.title}</span>
                  <span className="ml-2 text-sm text-zinc-500">/{p.slug} · {releaseCount(p.id)} releases</span>
                </span>
                <span className={`rounded-full px-2 py-0.5 text-xs ${p.published ? "bg-emerald-100 text-emerald-800" : "bg-zinc-200 text-zinc-700"}`}>
                  {p.published ? "Published" : "Draft"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
