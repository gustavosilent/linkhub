import "server-only";
import { asAnon } from "@/lib/db";

export interface ListedPage { path: string; title: string; updatedAt: Date }

/** Every publicly visible page. Runs as a visitor, so RLS leaves out drafts, removed and suspended ones. */
export async function listPublicPages(): Promise<ListedPage[]> {
  return asAnon(async (db) => (await db.query<ListedPage>(
    `select coalesce(parent.slug || '/', '') || p.slug as path, p.title, p.updated_at as "updatedAt"
       from pages p left join pages parent on parent.id = p.parent_id
      where p.parent_id is null or parent.id is not null
      order by p.created_at limit 5000`)).rows);
}
