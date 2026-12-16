import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { ImageUploader } from "@/components/ImageUploader";
import { PlatformIcon } from "@/components/PlatformIcon";
import { PLATFORMS, PLATFORM_LABELS } from "@/lib/discovery/types";
import { addLink, deleteLink, deletePage, moveLink, toggleFeatured, toggleLinkHidden, updatePage } from "../../actions";

export const metadata = { title: "Edit page · LinkHub" };
const btn = "rounded border border-zinc-300 px-2 py-1 text-xs hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900";

export default async function EditPage({ params, searchParams }: PageProps<"/dashboard/pages/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase, user } = await requireUser();

  const { data: page } = await supabase.from("pages").select("id, slug, title, bio, published, parent_id, background_url, profile_url").eq("id", id).eq("owner_id", user.id).maybeSingle();
  if (!page) notFound();
  const [{ data: links }, { data: parent }, { data: releases }] = await Promise.all([
    supabase.from("links").select("id, label, url, hidden, source, platform, featured").eq("page_id", id).order("position").order("created_at"),
    page.parent_id ? supabase.from("pages").select("slug, title").eq("id", page.parent_id).maybeSingle() : Promise.resolve({ data: null }),
    page.parent_id ? Promise.resolve({ data: [] }) : supabase.from("pages").select("id, title, published").eq("parent_id", id).order("created_at", { ascending: false }),
  ]);
  const publicPath = parent ? `/${parent.slug}/${page.slug}` : `/${page.slug}`;
  const error = typeof sp.error === "string" ? sp.error : null;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href="/dashboard" className="text-sm text-zinc-500 hover:underline">← All pages</Link>
        <h1 className="mt-2 text-2xl font-semibold">{page.title}</h1>
        <p className="text-sm text-zinc-500">
          {page.published ? <>Live at <a className="underline" href={publicPath} target="_blank" rel="noopener noreferrer">{publicPath}</a></> : "Draft: not visible to the public"}
          {parent && !page.published && " (also requires the artist page to be published)"}
        </p>
      </div>

      <form action={updatePage.bind(null, id)} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">Title
          <input name="title" defaultValue={page.title} required maxLength={120} className="rounded-lg border border-zinc-300 px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">Bio
          <textarea name="bio" defaultValue={page.bio ?? ""} maxLength={500} rows={3} className="rounded-lg border border-zinc-300 px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900" />
        </label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={page.published} /> Published</label>
        <button className="self-start rounded-lg bg-black px-4 py-2 text-sm font-medium text-white dark:bg-white dark:text-black">Save</button>
      </form>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Profile picture</h2>
        <p className="text-sm text-zinc-500">Square image shown above the name on your public page.</p>
        <ImageUploader kind="profile" pageId={id} current={page.profile_url} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Background image</h2>
        <ImageUploader kind="background" pageId={id} current={page.background_url} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Links</h2>
        <p className="text-sm text-zinc-500">Use <strong>Feature</strong> to highlight one link as a big button at the top of your page, for example your new single or your store.</p>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <ul className="flex flex-col gap-2">
          {(links ?? []).map((l, i, all) => (
            <li key={l.id} className="flex items-center gap-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
              <PlatformIcon platform={l.platform} size={32} />
              <div className={`min-w-0 flex-1 ${l.hidden ? "opacity-50" : ""}`}>
                <p className="font-medium">{l.label} {l.featured && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">Featured</span>} {l.hidden && <span className="text-xs text-zinc-500">(hidden)</span>}</p>
                <p className="truncate text-xs text-zinc-500">{l.url}</p>
              </div>
              <form action={moveLink.bind(null, l.id, "up")}><button className={btn} disabled={i === 0} aria-label="Move up">↑</button></form>
              <form action={moveLink.bind(null, l.id, "down")}><button className={btn} disabled={i === all.length - 1} aria-label="Move down">↓</button></form>
              <form action={toggleFeatured.bind(null, l.id)}><button className={btn} disabled={l.hidden && !l.featured}>{l.featured ? "Unfeature" : "Feature"}</button></form>
              <form action={toggleLinkHidden.bind(null, l.id)}><button className={btn}>{l.hidden ? "Show" : "Hide"}</button></form>
              <form action={deleteLink.bind(null, l.id)}><button className={btn}>Delete</button></form>
            </li>
          ))}
          {(links ?? []).length === 0 && <li className="text-sm text-zinc-500">No links yet.</li>}
        </ul>
        <form action={addLink.bind(null, id)} className="flex flex-wrap gap-2">
          <input name="label" placeholder="Label" required maxLength={80} className="w-40 rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900" />
          <input name="url" type="url" placeholder="https://…" required maxLength={2048} className="min-w-0 flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900" />
          <select name="platform" defaultValue="auto" aria-label="Link type" className="rounded-lg border border-zinc-300 px-2 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900">
            <option value="auto">Auto-detect type</option>
            {PLATFORMS.map((p) => <option key={p} value={p}>{PLATFORM_LABELS[p]}</option>)}
          </select>
          <button className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Add link</button>
        </form>
      </section>

      {!page.parent_id && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Releases</h2>
            <Link href={`/dashboard/new?type=release&parent=${id}`} className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700">Add release</Link>
          </div>
          <ul className="flex flex-col gap-2">
            {(releases ?? []).map((r) => (
              <li key={r.id}><Link href={`/dashboard/pages/${r.id}`} className="block rounded-xl border border-zinc-200 px-4 py-2 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900">
                {r.title} <span className="text-xs text-zinc-500">{r.published ? "Published" : "Draft"}</span></Link></li>
            ))}
          </ul>
        </section>
      )}

      <form action={deletePage.bind(null, id)} className="border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <button className="text-sm text-red-600 hover:underline">Delete this page{page.parent_id ? "" : " and its releases"}</button>
      </form>
    </div>
  );
}
