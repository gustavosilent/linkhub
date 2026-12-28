"use server";

import { headers } from "next/headers";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { endAdminSession, requireAdmin, startAdminSession } from "@/lib/admin";
import { asAdmin, type Db } from "@/lib/db";
import { pageTag } from "@/lib/public-pages";
import { throttle } from "@/lib/throttle";

const uuid = z.uuid();

export async function adminSignIn(formData: FormData) {
  const ip = ((await headers()).get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim();
  const wait = (await throttle(`admin-ip:${ip}`, 5, 900)) || (await throttle("admin-all", 60, 3600));
  if (wait) redirect("/admin?error=wait");
  if (!(await startAdminSession(String(formData.get("password") ?? "")))) redirect("/admin?error=password");
  redirect("/admin");
}

export async function adminSignOut() {
  await endAdminSession();
  redirect("/admin");
}

/** Expires the public cache of every page that could show the changed row. */
async function expire(db: Db, where: string, id: string) {
  const { rows } = await db.query<{ slug: string }>(
    `select distinct coalesce(parent.slug, p.slug) as slug from pages p
       left join pages parent on parent.id = p.parent_id where ${where}`, [id]);
  for (const r of rows) updateTag(pageTag(r.slug));
}

const MODERATED = {
  page: { table: "pages", where: "p.id = $1" },
  link: { table: "links", where: "p.id = (select page_id from links where id = $1)" },
  photo: { table: "photos", where: "p.id = (select page_id from photos where id = $1)" },
} as const;

/** Takes a page, link or photo offline (or restores it). The owner cannot undo this. */
export async function setRemoved(kind: "page" | "link" | "photo", id: string, removed: boolean) {
  await requireAdmin();
  if (!uuid.safeParse(id).success || !Object.hasOwn(MODERATED, kind)) return;
  const { table, where } = MODERATED[kind];
  await asAdmin(async (db) => {
    await db.query(`update ${table} set removed_at = case when $2 then now() end where id = $1`, [id, removed === true]);
    await expire(db, where, id);
  });
  redirect("/admin");
}

export async function setSuspended(userId: string, suspended: boolean) {
  await requireAdmin();
  if (!uuid.safeParse(userId).success) return;
  await asAdmin(async (db) => {
    await db.query(
      suspended === true ? "insert into suspended_users (user_id) values ($1) on conflict do nothing" : "delete from suspended_users where user_id = $1",
      [userId]);
    await expire(db, "p.owner_id = $1", userId);
  });
  redirect("/admin");
}
