"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { defaultLabel, detectPlatform, normalizeUrl } from "@/lib/discovery/normalize";
import { PLATFORMS } from "@/lib/discovery/types";
import { safeFetchBuffer } from "@/lib/discovery/ssrf";
import { asUser, type Db } from "@/lib/db";
import { isImportableImageHost, MAX_IMAGE_BYTES, sniffImage } from "@/lib/image";
import { pageTag } from "@/lib/public-pages";
import { cleanPastedUrl } from "@/lib/paste";
import { groupBySection } from "@/lib/sections";
import { childSlugSchema, rootSlugSchema } from "@/lib/slug";
import { putPageImage, removePageImage } from "@/lib/storage";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const ARTWORK_RE = /^https:\/\/(coverartarchive\.org|([a-z0-9-]+\.)*archive\.org)\/[^\s]*$/;
const linkInput = z.object({
  label: z.string().trim().min(1).max(80),
  url: z.string().max(2048),
  platform: z.enum(PLATFORMS).default("other"),
  source: z.enum(["discovered", "manual"]).default("discovered"),
});
const createInput = z.object({
  parentId: z.uuid().nullable(),
  mbid: z.uuid().nullable(),
  title: z.string().trim().min(1).max(120),
  bio: z.string().trim().max(500).nullish().transform((s) => s || null),
  slug: z.string(),
  artworkUrl: z.string().max(500).regex(ARTWORK_RE).nullable(),
  imageUrl: z.string().max(500).nullish(),
  links: z.array(linkInput).max(60),
});

const uuid = z.uuid();
const friendly = (msg: string | undefined) =>
  msg?.includes("duplicate key") ? "That address is already taken." :
  msg?.includes("limit reached") ? msg :
  "Something went wrong. Please try again.";

const message = (e: unknown) => (e instanceof Error ? e.message : undefined);

/** Root slug that public cache entries for this page are tagged with; null unless the caller owns the page. */
async function rootSlugOf(db: Db, userId: string, pageId: string): Promise<string | null> {
  const { rows: [page] } = await db.query<{ slug: string; parent_id: string | null }>(
    "select slug, parent_id from pages where id = $1 and owner_id = $2", [pageId, userId]);
  if (!page) return null;
  if (!page.parent_id) return page.slug;
  const { rows: [parent] } = await db.query<{ slug: string }>("select slug from pages where id = $1", [page.parent_id]);
  return parent?.slug ?? null;
}

/** Uploads validated image bytes to the caller's own folder and returns its public URL. */
async function storeImage(userId: string, pageId: string, bytes: Uint8Array): Promise<{ url: string } | { error: string }> {
  if (bytes.byteLength === 0) return { error: "That file is empty." };
  if (bytes.byteLength > MAX_IMAGE_BYTES) return { error: "Image is too large (max 4 MB)." };
  const kind = sniffImage(bytes);
  if (!kind) return { error: "Use a JPG, PNG or WebP image." };
  try {
    return { url: await putPageImage(userId, pageId, bytes, kind) };
  } catch (e) {
    console.error("image upload failed", message(e));
    return { error: "Upload failed. Please try again." };
  }
}

/** A leftover file is harmless, so failing to delete it must not fail the user's action. */
async function removeStoredImage(userId: string, url: string | null | undefined) {
  await removePageImage(userId, url).catch((e) => console.error("image delete failed", message(e)));
}

type ImageColumn = "background_url" | "profile_url";

/** Sets an image column and returns the previous value, or undefined if the page is not the caller's. */
async function swapImage(userId: string, pageId: string, column: ImageColumn, url: string | null): Promise<string | null | undefined> {
  return asUser(userId, async (db) => {
    // `column` is one of two literals, never user input.
    const { rows: [before] } = await db.query<{ url: string | null }>(
      `select ${column} as url from pages where id = $1 and owner_id = $2 for update`, [pageId, userId]);
    if (!before) return undefined;
    await db.query(`update pages set ${column} = $1 where id = $2`, [url, pageId]);
    return before.url;
  });
}

export async function createPage(raw: unknown): Promise<Result<{ id: string }>> {
  const { user } = await requireUser();
  const parsed = createInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Some fields are invalid." };
  const input = parsed.data;

  const slugParsed = (input.parentId ? childSlugSchema : rootSlugSchema).safeParse(input.slug);
  if (!slugParsed.success) return { ok: false, error: slugParsed.error.issues[0]?.message ?? "Invalid address." };

  // Never trust client-supplied URLs: re-normalize and re-detect everything.
  const links = input.links.flatMap((l) => {
    const url = normalizeUrl(l.url);
    if (!url) return [];
    const detected = detectPlatform(url);
    return [{ label: l.label, url, platform: detected === "other" ? l.platform : detected, source: l.source }];
  });

  let created: { id: string; rootSlug: string } | null;
  try {
    // One transaction: no half-created pages.
    created = await asUser(user.id, async (db) => {
      let rootSlug = slugParsed.data;
      if (input.parentId) {
        const { rows: [parent] } = await db.query<{ slug: string }>(
          "select slug from pages where id = $1 and owner_id = $2 and parent_id is null", [input.parentId, user.id]);
        if (!parent) return null;
        rootSlug = parent.slug;
      }
      const { rows: [page] } = await db.query<{ id: string }>(
        "insert into pages (parent_id, slug, title, bio, artwork_url, mbid, published) values ($1, $2, $3, $4, $5, $6, true) returning id",
        [input.parentId, slugParsed.data, input.title, input.bio ?? null, input.artworkUrl, input.mbid]);
      for (const [position, l] of links.entries()) {
        await db.query(
          "insert into links (page_id, label, url, platform, source, position) values ($1, $2, $3, $4, $5, $6)",
          [page.id, l.label, l.url, l.platform, l.source, position]);
      }
      return { id: page.id, rootSlug };
    });
  } catch (e) {
    return { ok: false, error: friendly(message(e)) };
  }
  if (!created) return { ok: false, error: "Parent page not found." };

  // Best effort: pull the artist photo discovered on Deezer / Cover Art Archive in as the page background.
  if (input.imageUrl && isImportableImageHost(input.imageUrl)) {
    try {
      const bytes = await safeFetchBuffer(input.imageUrl, { maxBytes: MAX_IMAGE_BYTES });
      const stored = bytes ? await storeImage(user.id, created.id, bytes) : null;
      if (stored && "url" in stored) await swapImage(user.id, created.id, "background_url", stored.url);
    } catch {
      /* the page is still created without a background */
    }
  }
  updateTag(pageTag(created.rootSlug));
  revalidatePath("/dashboard");
  return { ok: true, id: created.id };
}

const pageEdit = z.object({
  title: z.string().trim().min(1).max(120),
  bio: z.string().trim().max(500).transform((s) => s || null),
  published: z.boolean(),
});

export async function updatePage(pageId: string, formData: FormData): Promise<void> {
  const { user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return;
  const parsed = pageEdit.safeParse({
    title: formData.get("title"),
    bio: formData.get("bio") ?? "",
    published: formData.get("published") === "on",
  });
  if (!parsed.success) return;
  const { title, bio, published } = parsed.data;
  const rootSlug = await asUser(user.id, async (db) => {
    const slug = await rootSlugOf(db, user.id, pageId);
    if (slug) await db.query("update pages set title = $1, bio = $2, published = $3 where id = $4 and owner_id = $5", [title, bio, published, pageId, user.id]);
    return slug;
  });
  if (!rootSlug) return;
  updateTag(pageTag(rootSlug));
  revalidatePath(`/dashboard/pages/${pageId}`);
  revalidatePath("/dashboard");
}

export async function togglePublished(pageId: string): Promise<void> {
  await changePage(pageId, async (db) => {
    await db.query("update pages set published = not published where id = $1", [pageId]);
  });
  revalidatePath("/dashboard");
}

export async function deletePage(pageId: string): Promise<void> {
  const { user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return;
  const images: (string | null)[] = [];
  const rootSlug = await asUser(user.id, async (db) => {
    const slug = await rootSlugOf(db, user.id, pageId);
    if (!slug) return null;
    const { rows } = await db.query<{ background_url: string | null; profile_url: string | null }>(
      "select background_url, profile_url from pages where id = $1 or parent_id = $1", [pageId]);
    images.push(...rows.flatMap((r) => [r.background_url, r.profile_url]));
    const photos = await db.query<{ url: string }>(
      "select url from photos where page_id in (select id from pages where id = $1 or parent_id = $1)", [pageId]);
    images.push(...photos.rows.map((r) => r.url));
    await db.query("delete from pages where id = $1 and owner_id = $2", [pageId, user.id]);
    return slug;
  });
  if (!rootSlug) return;
  for (const url of images) await removeStoredImage(user.id, url);
  updateTag(pageTag(rootSlug));
  redirect("/dashboard");
}

const sectionName = z.string().trim().max(40).transform((s) => s || null);
const linkForm = z.object({
  label: z.string().trim().max(80),
  url: z.string().trim().max(2048),
  platform: z.enum(PLATFORMS).or(z.literal("auto")).default("auto"),
  section: sectionName,
});
const editorError = (pageId: string, msg: string) => `/dashboard/pages/${pageId}?error=${encodeURIComponent(msg)}#links`;

/** Validates the add/edit link form. A missing name is filled in from the address; "https://" may be left out. */
function readLinkForm(formData: FormData) {
  const parsed = linkForm.safeParse({
    label: formData.get("label") ?? "", url: formData.get("url"), platform: formData.get("platform") || "auto", section: formData.get("section") ?? "",
  });
  if (!parsed.success) return null;
  const { url: rawInput, platform: chosen, section } = parsed.data;
  const raw = cleanPastedUrl(rawInput);
  const url = normalizeUrl(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
  if (!url) return null;
  const platform = chosen === "auto" ? detectPlatform(url) : chosen;
  return { url, platform, section, label: parsed.data.label || defaultLabel(platform, url).slice(0, 80) };
}
const BAD_LINK = "Enter a valid web address, such as example.com/page.";

export async function addLink(pageId: string, formData: FormData): Promise<void> {
  const { user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return;
  const link = readLinkForm(formData);
  if (!link) redirect(editorError(pageId, BAD_LINK));

  let rootSlug: string | null = null;
  let failure: string | null = null;
  try {
    rootSlug = await asUser(user.id, async (db) => {
      const slug = await rootSlugOf(db, user.id, pageId);
      if (!slug) return null;
      await db.query(
        `insert into links (page_id, label, url, platform, section, source, position)
         values ($1, $2, $3, $4, $5, 'manual', (select coalesce(max(position) + 1, 0) from links where page_id = $1))`,
        [pageId, link.label, link.url, link.platform, link.section]);
      return slug;
    });
  } catch (e) {
    failure = friendly(message(e));
  }
  if (failure) redirect(editorError(pageId, failure));
  if (!rootSlug) return;
  updateTag(pageTag(rootSlug));
  revalidatePath(`/dashboard/pages/${pageId}`);
  revalidatePath("/dashboard");
}

/** Changes a link in place, so its click history and position are kept. */
export async function updateLink(linkId: string, pageId: string, formData: FormData): Promise<void> {
  const link = readLinkForm(formData);
  if (!link) redirect(editorError(uuid.parse(pageId), BAD_LINK));
  await changeLink(linkId, async (db) => {
    await db.query(
      "update links set label = $1, url = $2, platform = $3, section = $4, source = case when url = $2 then source else 'manual' end where id = $5",
      [link.label, link.url, link.platform, link.section, linkId]);
  });
  redirect(`/dashboard/pages/${uuid.parse(pageId)}#links`); // closes the edit form
}

/** Runs a change on a page only if it belongs to the caller, then refreshes the affected caches. */
async function changePage(pageId: string, change: (db: Db) => Promise<void>): Promise<void> {
  const { user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return;
  const rootSlug = await asUser(user.id, async (db) => {
    const slug = await rootSlugOf(db, user.id, pageId);
    if (slug) await change(db);
    return slug;
  });
  if (!rootSlug) return;
  updateTag(pageTag(rootSlug));
  revalidatePath(`/dashboard/pages/${pageId}`);
  revalidatePath("/dashboard");
}

const orderedLinks = async (db: Db, pageId: string) =>
  (await db.query<{ id: string; section: string | null }>("select id, section from links where page_id = $1 order by position, created_at", [pageId])).rows;

const renumber = (db: Db, table: "links" | "photos", ids: string[]) =>
  db.query(`update ${table} t set position = o.n - 1 from unnest($1::uuid[]) with ordinality as o(id, n) where t.id = o.id`, [ids]);

/** Renames a section heading; an empty name removes the heading and keeps its links. */
export async function renameSection(pageId: string, name: string, formData: FormData): Promise<void> {
  const next = sectionName.safeParse(formData.get("section") ?? "");
  if (!next.success) return;
  await changePage(pageId, async (db) => {
    await db.query("update links set section = $1 where page_id = $2 and section = $3", [next.data, pageId, name]);
  });
}

export async function moveSection(pageId: string, name: string, direction: "up" | "down"): Promise<void> {
  await changePage(pageId, async (db) => {
    const groups = groupBySection(await orderedLinks(db, pageId));
    const i = groups.findIndex((g) => g.name === name);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || !groups[j]?.name) return; // links without a heading always stay on top
    [groups[i], groups[j]] = [groups[j], groups[i]];
    await renumber(db, "links", groups.flatMap((g) => g.items.map((l) => l.id)));
  });
}

interface OwnedLink { id: string; page_id: string; hidden: boolean; featured: boolean }

/** Runs a change on a link only if its page belongs to the caller, then refreshes the affected caches. */
async function changeLink(linkId: string, change: (db: Db, link: OwnedLink) => Promise<void>): Promise<void> {
  const { user } = await requireUser();
  if (!uuid.safeParse(linkId).success) return;
  const done = await asUser(user.id, async (db) => {
    const { rows: [link] } = await db.query<OwnedLink>("select id, page_id, hidden, featured from links where id = $1", [linkId]);
    if (!link) return null;
    const rootSlug = await rootSlugOf(db, user.id, link.page_id);
    if (!rootSlug) return null;
    await change(db, link);
    return { rootSlug, pageId: link.page_id };
  });
  if (!done) return;
  updateTag(pageTag(done.rootSlug));
  revalidatePath(`/dashboard/pages/${done.pageId}`);
}

export async function toggleLinkHidden(linkId: string): Promise<void> {
  await changeLink(linkId, async (db, link) => {
    await db.query(
      link.hidden ? "update links set hidden = false where id = $1" : "update links set hidden = true, featured = false where id = $1",
      [linkId]);
  });
}

export async function deleteLink(linkId: string): Promise<void> {
  await changeLink(linkId, async (db) => {
    await db.query("delete from links where id = $1", [linkId]);
  });
}

/** Swaps a link with its neighbour under the same heading. */
export async function moveLink(linkId: string, direction: "up" | "down"): Promise<void> {
  await changeLink(linkId, async (db, link) => {
    const all = await orderedLinks(db, link.page_id);
    const mine = all.find((l) => l.id === linkId);
    if (!mine) return;
    const peers = all.filter((l) => l.section === mine.section);
    const other = peers[peers.indexOf(mine) + (direction === "up" ? -1 : 1)];
    if (!other) return;
    const ids = all.map((l) => l.id);
    const i = ids.indexOf(mine.id);
    const j = ids.indexOf(other.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await renumber(db, "links", ids);
  });
}

async function setImage(pageId: string, column: ImageColumn, formData: FormData): Promise<Result> {
  const { user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return { ok: false, error: "Page not found." };
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "Choose an image first." };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "Image is too large (max 4 MB)." };
  const rootSlug = await asUser(user.id, (db) => rootSlugOf(db, user.id, pageId));
  if (!rootSlug) return { ok: false, error: "Page not found." };

  const stored = await storeImage(user.id, pageId, new Uint8Array(await file.arrayBuffer()));
  if ("error" in stored) return { ok: false, error: stored.error };

  let before: string | null | undefined;
  try {
    before = await swapImage(user.id, pageId, column, stored.url);
  } catch (e) {
    console.error("image save failed", message(e));
  }
  if (before === undefined) {
    await removeStoredImage(user.id, stored.url);
    return { ok: false, error: "Could not save the image." };
  }
  await removeStoredImage(user.id, before);
  updateTag(pageTag(rootSlug));
  revalidatePath(`/dashboard/pages/${pageId}`);
  return { ok: true };
}

async function removeImage(pageId: string, column: ImageColumn): Promise<void> {
  const { user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return;
  const rootSlug = await asUser(user.id, (db) => rootSlugOf(db, user.id, pageId));
  if (!rootSlug) return;
  await removeStoredImage(user.id, await swapImage(user.id, pageId, column, null));
  updateTag(pageTag(rootSlug));
  revalidatePath(`/dashboard/pages/${pageId}`);
  revalidatePath("/dashboard");
}

export async function setBackground(pageId: string, formData: FormData): Promise<Result> {
  return setImage(pageId, "background_url", formData);
}
export async function removeBackground(pageId: string): Promise<void> {
  await removeImage(pageId, "background_url");
}
export async function setProfileImage(pageId: string, formData: FormData): Promise<Result> {
  return setImage(pageId, "profile_url", formData);
}
export async function removeProfileImage(pageId: string): Promise<void> {
  await removeImage(pageId, "profile_url");
}

/** Highlights one link on the page (big button on top). Selecting it again removes the highlight. */
export async function toggleFeatured(linkId: string): Promise<void> {
  await changeLink(linkId, async (db, link) => {
    if (link.featured) {
      await db.query("update links set featured = false where id = $1", [linkId]);
    } else if (!link.hidden) {
      await db.query("update links set featured = false where page_id = $1 and featured", [link.page_id]);
      await db.query("update links set featured = true where id = $1", [linkId]);
    }
  });
}

const caption = z.string().trim().max(120).transform((s) => s || null);

export async function addPhoto(pageId: string, formData: FormData): Promise<Result> {
  const { user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return { ok: false, error: "Page not found." };
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "Choose an image first." };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "Image is too large (max 4 MB)." };
  const rootSlug = await asUser(user.id, (db) => rootSlugOf(db, user.id, pageId));
  if (!rootSlug) return { ok: false, error: "Page not found." };

  const stored = await storeImage(user.id, pageId, new Uint8Array(await file.arrayBuffer()));
  if ("error" in stored) return { ok: false, error: stored.error };
  try {
    await asUser(user.id, (db) => db.query(
      "insert into photos (page_id, url, position) values ($1, $2, (select coalesce(max(position) + 1, 0) from photos where page_id = $1))",
      [pageId, stored.url]));
  } catch (e) {
    await removeStoredImage(user.id, stored.url);
    return { ok: false, error: friendly(message(e)) };
  }
  updateTag(pageTag(rootSlug));
  revalidatePath(`/dashboard/pages/${pageId}`);
  return { ok: true };
}

export async function updatePhoto(pageId: string, photoId: string, formData: FormData): Promise<void> {
  const text = caption.safeParse(formData.get("caption") ?? "");
  if (!uuid.safeParse(photoId).success || !text.success) return;
  await changePage(pageId, async (db) => {
    await db.query("update photos set caption = $1 where id = $2 and page_id = $3", [text.data, photoId, pageId]);
  });
}

export async function movePhoto(pageId: string, photoId: string, direction: "up" | "down"): Promise<void> {
  await changePage(pageId, async (db) => {
    const ids = (await db.query<{ id: string }>("select id from photos where page_id = $1 order by position, created_at", [pageId])).rows.map((r) => r.id);
    const i = ids.indexOf(photoId);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await renumber(db, "photos", ids);
  });
}

export async function deletePhoto(pageId: string, photoId: string): Promise<void> {
  if (!uuid.safeParse(photoId).success) return;
  const { user } = await requireUser();
  let url: string | undefined;
  await changePage(pageId, async (db) => {
    url = (await db.query<{ url: string }>("delete from photos where id = $1 and page_id = $2 returning url", [photoId, pageId])).rows[0]?.url;
  });
  await removeStoredImage(user.id, url);
}
