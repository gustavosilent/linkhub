"use server";

import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getAuth } from "@/lib/auth-server";
import { asUser, getPool } from "@/lib/db";
import { pageTag } from "@/lib/public-pages";
import { removePageImage } from "@/lib/storage";

/** Deletes the account and, by cascade, its pages, links, clicks and sessions, plus its images. */
export async function deleteAccount(formData: FormData) {
  const { user } = await requireUser();
  if (formData.get("confirm") !== "DELETE") redirect("/dashboard/account?error=1");
  const pages = await asUser(user.id, async (db) => (await db.query<{ slug: string; parent_id: string | null; background_url: string | null; profile_url: string | null }>(
    "select slug, parent_id, background_url, profile_url from pages where owner_id = $1", [user.id])).rows);
  const photos = await asUser(user.id, async (db) => (await db.query<{ url: string }>(
    "select f.url from photos f join pages p on p.id = f.page_id where p.owner_id = $1", [user.id])).rows);
  await getPool().query('delete from "user" where id = $1', [user.id]);
  for (const p of pages) {
    if (!p.parent_id) updateTag(pageTag(p.slug));
    for (const url of [p.background_url, p.profile_url]) {
      await removePageImage(user.id, url).catch((e) => console.error("image delete failed", e instanceof Error ? e.message : e));
    }
  }
  for (const { url } of photos) {
    await removePageImage(user.id, url).catch((e) => console.error("image delete failed", e instanceof Error ? e.message : e));
  }
  await getAuth().api.signOut({ headers: await headers() }); // clears the cookie
  redirect("/");
}
