"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { detectPlatform, normalizeUrl } from "@/lib/discovery/normalize";
import { PLATFORMS } from "@/lib/discovery/types";
import { safeFetchBuffer } from "@/lib/discovery/ssrf";
import { isImportableImageHost, MAX_IMAGE_BYTES, sniffImage, storagePathFromUrl } from "@/lib/image";
import { pageTag } from "@/lib/public-pages";
import { childSlugSchema, rootSlugSchema } from "@/lib/slug";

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

/** Root slug that public cache entries for this page are tagged with. */
async function rootSlugOf(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], userId: string, pageId: string) {
  const { data: page } = await supabase.from("pages").select("slug, parent_id, owner_id").eq("id", pageId).maybeSingle();
  if (!page || page.owner_id !== userId) return null;
  if (!page.parent_id) return page.slug as string;
  const { data: parent } = await supabase.from("pages").select("slug").eq("id", page.parent_id).maybeSingle();
  return (parent?.slug as string | undefined) ?? null;
}


type Sb = Awaited<ReturnType<typeof requireUser>>["supabase"];

/** Uploads validated image bytes to the caller's own storage folder and returns its public URL. */
async function storeImage(supabase: Sb, userId: string, pageId: string, bytes: Uint8Array): Promise<{ url: string } | { error: string }> {
  if (bytes.byteLength === 0) return { error: "That file is empty." };
  if (bytes.byteLength > MAX_IMAGE_BYTES) return { error: "Image is too large (max 4 MB)." };
  const kind = sniffImage(bytes);
  if (!kind) return { error: "Use a JPG, PNG or WebP image." };
  const path = `${userId}/${pageId}-${crypto.randomUUID()}.${kind.ext}`;
  const { error } = await supabase.storage.from("page-images").upload(path, bytes, { contentType: kind.mime, cacheControl: "31536000", upsert: false });
  if (error) return { error: "Upload failed. Please try again." };
  return { url: supabase.storage.from("page-images").getPublicUrl(path).data.publicUrl };
}

async function removeStoredImage(supabase: Sb, userId: string, url: string | null | undefined) {
  const path = storagePathFromUrl(url);
  if (path && path.startsWith(`${userId}/`)) await supabase.storage.from("page-images").remove([path]);
}

export async function createPage(raw: unknown): Promise<Result<{ id: string }>> {
  const { supabase, user } = await requireUser();
  const parsed = createInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Some fields are invalid." };
  const input = parsed.data;

  const slugParsed = (input.parentId ? childSlugSchema : rootSlugSchema).safeParse(input.slug);
  if (!slugParsed.success) return { ok: false, error: slugParsed.error.issues[0]?.message ?? "Invalid address." };

  let rootSlug = slugParsed.data;
  if (input.parentId) {
    const { data: parent } = await supabase.from("pages").select("slug, owner_id, parent_id").eq("id", input.parentId).maybeSingle();
    if (!parent || parent.owner_id !== user.id || parent.parent_id) return { ok: false, error: "Parent page not found." };
    rootSlug = parent.slug;
  }

  // Never trust client-supplied URLs: re-normalize and re-detect everything.
  const links = input.links.flatMap((l) => {
    const url = normalizeUrl(l.url);
    if (!url) return [];
    const detected = detectPlatform(url);
    return [{ label: l.label, url, platform: detected === "other" ? l.platform : detected, source: l.source }];
  });

  const { data: page, error } = await supabase
    .from("pages")
    .insert({ parent_id: input.parentId, slug: slugParsed.data, title: input.title, artwork_url: input.artworkUrl, mbid: input.mbid })
    .select("id")
    .single();
  if (error || !page) return { ok: false, error: friendly(error?.message) };

  if (links.length) {
    const { error: linkErr } = await supabase.from("links").insert(links.map((l, i) => ({ ...l, page_id: page.id, position: i })));
    if (linkErr) {
      await supabase.from("pages").delete().eq("id", page.id); // compensate: no half-created pages
      return { ok: false, error: friendly(linkErr.message) };
    }
  }
  // Best effort: pull the artist photo discovered on Deezer / Cover Art Archive in as the page background.
  if (input.imageUrl && isImportableImageHost(input.imageUrl)) {
    try {
      const bytes = await safeFetchBuffer(input.imageUrl, { maxBytes: MAX_IMAGE_BYTES });
      const stored = bytes ? await storeImage(supabase, user.id, page.id, bytes) : null;
      if (stored && "url" in stored) await supabase.from("pages").update({ background_url: stored.url }).eq("id", page.id);
    } catch {
      /* the page is still created without a background */
    }
  }
  updateTag(pageTag(rootSlug));
  revalidatePath("/dashboard");
  return { ok: true, id: page.id };
}

const pageEdit = z.object({
  title: z.string().trim().min(1).max(120),
  bio: z.string().trim().max(500).transform((s) => s || null),
  published: z.boolean(),
});

export async function updatePage(pageId: string, formData: FormData): Promise<void> {
  const { supabase, user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return;
  const parsed = pageEdit.safeParse({
    title: formData.get("title"),
    bio: formData.get("bio") ?? "",
    published: formData.get("published") === "on",
  });
  if (!parsed.success) return;
  const rootSlug = await rootSlugOf(supabase, user.id, pageId);
  if (!rootSlug) return;
  await supabase.from("pages").update(parsed.data).eq("id", pageId).eq("owner_id", user.id);
  updateTag(pageTag(rootSlug));
  revalidatePath(`/dashboard/pages/${pageId}`);
}

export async function deletePage(pageId: string): Promise<void> {
  const { supabase, user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return;
  const rootSlug = await rootSlugOf(supabase, user.id, pageId);
  if (!rootSlug) return;
  await supabase.from("pages").delete().eq("id", pageId).eq("owner_id", user.id);
  updateTag(pageTag(rootSlug));
  redirect("/dashboard");
}

const manualLink = z.object({
  label: z.string().trim().min(1).max(80),
  url: z.string().max(2048),
  platform: z.enum(PLATFORMS).or(z.literal("auto")).default("auto"),
});

export async function addLink(pageId: string, formData: FormData): Promise<void> {
  const { supabase, user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return;
  const parsed = manualLink.safeParse({ label: formData.get("label"), url: formData.get("url"), platform: formData.get("platform") || "auto" });
  const url = parsed.success ? normalizeUrl(parsed.data.url) : null;
  if (!parsed.success || !url) redirect(`/dashboard/pages/${pageId}?error=${encodeURIComponent("Enter a valid https:// link and a label.")}`);
  const rootSlug = await rootSlugOf(supabase, user.id, pageId);
  if (!rootSlug) return;
  const { count } = await supabase.from("links").select("id", { count: "exact", head: true }).eq("page_id", pageId);
  const { error } = await supabase.from("links").insert({
    page_id: pageId, label: parsed.data.label, url, platform: parsed.data.platform === "auto" ? detectPlatform(url) : parsed.data.platform, source: "manual", position: count ?? 0,
  });
  if (error) redirect(`/dashboard/pages/${pageId}?error=${encodeURIComponent(friendly(error.message))}`);
  updateTag(pageTag(rootSlug));
  revalidatePath(`/dashboard/pages/${pageId}`);
}

/** Loads a link only if its page belongs to the caller. */
async function ownedLink(linkId: string) {
  const { supabase, user } = await requireUser();
  if (!uuid.safeParse(linkId).success) return null;
  const { data: link } = await supabase.from("links").select("id, page_id, hidden").eq("id", linkId).maybeSingle();
  if (!link) return null;
  const rootSlug = await rootSlugOf(supabase, user.id, link.page_id);
  return rootSlug ? { supabase, link, rootSlug } : null;
}

export async function toggleLinkHidden(linkId: string): Promise<void> {
  const ctx = await ownedLink(linkId);
  if (!ctx) return;
  await ctx.supabase.from("links").update(ctx.link.hidden ? { hidden: false } : { hidden: true, featured: false }).eq("id", linkId);
  updateTag(pageTag(ctx.rootSlug));
  revalidatePath(`/dashboard/pages/${ctx.link.page_id}`);
}

export async function deleteLink(linkId: string): Promise<void> {
  const ctx = await ownedLink(linkId);
  if (!ctx) return;
  await ctx.supabase.from("links").delete().eq("id", linkId);
  updateTag(pageTag(ctx.rootSlug));
  revalidatePath(`/dashboard/pages/${ctx.link.page_id}`);
}

export async function moveLink(linkId: string, direction: "up" | "down"): Promise<void> {
  const ctx = await ownedLink(linkId);
  if (!ctx) return;
  const { data: siblings } = await ctx.supabase
    .from("links").select("id").eq("page_id", ctx.link.page_id).order("position").order("created_at");
  const ids = (siblings ?? []).map((s) => s.id as string);
  const i = ids.indexOf(linkId);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await Promise.all(ids.map((id, position) => ctx.supabase.from("links").update({ position }).eq("id", id)));
  updateTag(pageTag(ctx.rootSlug));
  revalidatePath(`/dashboard/pages/${ctx.link.page_id}`);
}

export async function setBackground(pageId: string, formData: FormData): Promise<Result> {
  const { supabase, user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return { ok: false, error: "Page not found." };
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "Choose an image first." };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "Image is too large (max 4 MB)." };
  const rootSlug = await rootSlugOf(supabase, user.id, pageId);
  if (!rootSlug) return { ok: false, error: "Page not found." };

  const stored = await storeImage(supabase, user.id, pageId, new Uint8Array(await file.arrayBuffer()));
  if ("error" in stored) return { ok: false, error: stored.error };

  const { data: before } = await supabase.from("pages").select("background_url").eq("id", pageId).maybeSingle();
  const { error } = await supabase.from("pages").update({ background_url: stored.url }).eq("id", pageId).eq("owner_id", user.id);
  if (error) {
    await removeStoredImage(supabase, user.id, stored.url);
    return { ok: false, error: "Could not save the image." };
  }
  await removeStoredImage(supabase, user.id, before?.background_url);
  updateTag(pageTag(rootSlug));
  revalidatePath(`/dashboard/pages/${pageId}`);
  return { ok: true };
}

export async function removeBackground(pageId: string): Promise<void> {
  const { supabase, user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return;
  const rootSlug = await rootSlugOf(supabase, user.id, pageId);
  if (!rootSlug) return;
  const { data: before } = await supabase.from("pages").select("background_url").eq("id", pageId).maybeSingle();
  await supabase.from("pages").update({ background_url: null }).eq("id", pageId).eq("owner_id", user.id);
  await removeStoredImage(supabase, user.id, before?.background_url);
  updateTag(pageTag(rootSlug));
  revalidatePath(`/dashboard/pages/${pageId}`);
}

export async function setProfileImage(pageId: string, formData: FormData): Promise<Result> {
  const { supabase, user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return { ok: false, error: "Page not found." };
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "Choose an image first." };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "Image is too large (max 4 MB)." };
  const rootSlug = await rootSlugOf(supabase, user.id, pageId);
  if (!rootSlug) return { ok: false, error: "Page not found." };

  const stored = await storeImage(supabase, user.id, pageId, new Uint8Array(await file.arrayBuffer()));
  if ("error" in stored) return { ok: false, error: stored.error };

  const { data: before } = await supabase.from("pages").select("profile_url").eq("id", pageId).maybeSingle();
  const { error } = await supabase.from("pages").update({ profile_url: stored.url }).eq("id", pageId).eq("owner_id", user.id);
  if (error) {
    await removeStoredImage(supabase, user.id, stored.url);
    return { ok: false, error: "Could not save the image." };
  }
  await removeStoredImage(supabase, user.id, before?.profile_url);
  updateTag(pageTag(rootSlug));
  revalidatePath(`/dashboard/pages/${pageId}`);
  return { ok: true };
}

export async function removeProfileImage(pageId: string): Promise<void> {
  const { supabase, user } = await requireUser();
  if (!uuid.safeParse(pageId).success) return;
  const rootSlug = await rootSlugOf(supabase, user.id, pageId);
  if (!rootSlug) return;
  const { data: before } = await supabase.from("pages").select("profile_url").eq("id", pageId).maybeSingle();
  await supabase.from("pages").update({ profile_url: null }).eq("id", pageId).eq("owner_id", user.id);
  await removeStoredImage(supabase, user.id, before?.profile_url);
  updateTag(pageTag(rootSlug));
  revalidatePath(`/dashboard/pages/${pageId}`);
}

/** Highlights one link on the page (big button on top). Selecting it again removes the highlight. */
export async function toggleFeatured(linkId: string): Promise<void> {
  const { supabase, user } = await requireUser();
  if (!uuid.safeParse(linkId).success) return;
  const { data: link } = await supabase.from("links").select("id, page_id, featured, hidden").eq("id", linkId).maybeSingle();
  if (!link) return;
  const rootSlug = await rootSlugOf(supabase, user.id, link.page_id);
  if (!rootSlug) return;
  if (link.featured) {
    await supabase.from("links").update({ featured: false }).eq("id", linkId);
  } else if (!link.hidden) {
    await supabase.from("links").update({ featured: false }).eq("page_id", link.page_id).eq("featured", true);
    await supabase.from("links").update({ featured: true }).eq("id", linkId);
  }
  updateTag(pageTag(rootSlug));
  revalidatePath(`/dashboard/pages/${link.page_id}`);
}
