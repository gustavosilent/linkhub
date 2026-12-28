import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { Icon, type IconName } from "@/components/Icon";
import { ImageUploader } from "@/components/ImageUploader";
import { PhotoUploader } from "@/components/PhotoUploader";
import { PlatformIcon } from "@/components/PlatformIcon";
import { SubmitButton } from "@/components/SubmitButton";
import { PLATFORMS, PLATFORM_LABELS } from "@/lib/discovery/types";
import { groupBySection } from "@/lib/sections";
import {
  addLink, deleteLink, deletePage, deletePhoto, moveLink, movePhoto, moveSection, renameSection,
  toggleFeatured, toggleLinkHidden, updateLink, updatePage, updatePhoto,
} from "../../actions";

export const metadata = { title: "Edit page · LinkHub" };

interface LinkRow { id: string; label: string; url: string; hidden: boolean; platform: string; featured: boolean; removed: boolean; section: string | null }
interface PhotoRow { id: string; url: string; caption: string | null; removed: boolean }

const PLATFORM_OPTIONS = [...PLATFORMS].sort((a, b) => PLATFORM_LABELS[a].localeCompare(PLATFORM_LABELS[b]));

/** Fields shared by "add a link" and "edit a link". */
function LinkFields({ link }: { link?: LinkRow }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="label sm:col-span-2">Web address
        <input name="url" defaultValue={link?.url} placeholder="example.com/your-page" required maxLength={2048} inputMode="url" autoCapitalize="none" className="input" />
      </label>
      <label className="label">Name <span className="sr-only">(optional)</span>
        <input name="label" defaultValue={link?.label} placeholder="Filled in from the address if empty" maxLength={80} className="input" />
      </label>
      <label className="label">Section (optional)
        <input name="section" defaultValue={link?.section ?? ""} placeholder="e.g. Music, Groups, Photos" maxLength={40} list="sections" className="input" />
      </label>
      <label className="label sm:col-span-2">Type and icon
        <select name="platform" defaultValue={link?.platform ?? "auto"} className="input">
          <option value="auto">Detect from the address</option>
          {PLATFORM_OPTIONS.map((p) => <option key={p} value={p}>{PLATFORM_LABELS[p]}</option>)}
        </select>
      </label>
    </div>
  );
}

function IconButton({ action, icon, label, disabled }: { action: () => Promise<void>; icon: IconName; label: string; disabled?: boolean }) {
  return (
    <form action={action}>
      <button className="icon-btn" disabled={disabled} aria-label={label} title={label}><Icon name={icon} /></button>
    </form>
  );
}

function LinkItem({ link: l, pageId, first, last }: { link: LinkRow; pageId: string; first: boolean; last: boolean }) {
  return (
    <li data-link={l.label} className="card p-3">
      <div className="flex flex-wrap items-center gap-3">
        <PlatformIcon platform={l.platform} size={40} />
        <div className={`min-w-0 flex-1 basis-40 ${l.hidden ? "opacity-50" : ""}`}>
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <span className="truncate">{l.label}</span>
            {l.featured && <span className="chip bg-violet-100 text-violet-800">Featured</span>}
            {l.hidden && <span className="chip bg-zinc-200 text-zinc-700">Hidden</span>}
            {l.removed && <span className="chip bg-red-100 text-red-700">Removed by a moderator</span>}
          </p>
          <p className="truncate text-xs text-zinc-500">{l.url}</p>
        </div>
        <div className="ml-auto flex items-center">
          <IconButton action={moveLink.bind(null, l.id, "up")} icon="up" label="Move up" disabled={first} />
          <IconButton action={moveLink.bind(null, l.id, "down")} icon="down" label="Move down" disabled={last} />
          <IconButton action={toggleFeatured.bind(null, l.id)} icon="star" label={l.featured ? "Stop featuring" : "Feature at the top"} disabled={l.hidden && !l.featured} />
          <IconButton action={toggleLinkHidden.bind(null, l.id)} icon={l.hidden ? "eyeOff" : "eye"} label={l.hidden ? "Show" : "Hide"} />
        </div>
      </div>
      {/* Keyed by content, so a saved edit comes back closed with the new values. */}
      <details key={`${l.label}|${l.url}|${l.platform}|${l.section}`} className="group mt-2">
        <summary className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-violet-700 dark:text-violet-300">
          <Icon name="edit" size={15} /> Edit or remove
        </summary>
        <form action={updateLink.bind(null, l.id, pageId)} className="mt-3 flex flex-col gap-3">
          <LinkFields link={l} />
          <SubmitButton className="btn btn-primary self-start" pendingText="Saving…">Save link</SubmitButton>
        </form>
        <form action={deleteLink.bind(null, l.id)} className="mt-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <button className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-red-600 hover:underline"><Icon name="trash" size={15} /> Remove this link and its click history</button>
        </form>
      </details>
    </li>
  );
}

function Panel({ id, title, hint, children }: { id?: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-4 flex-col gap-3">
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        {hint && <p className="muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export default async function EditPage({ params, searchParams }: PageProps<"/dashboard/pages/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const { user } = await requireUser();

  const data = await asUser(user.id, async (db) => {
    const { rows: [page] } = await db.query<{ id: string; slug: string; title: string; bio: string | null; published: boolean; parent_id: string | null; background_url: string | null; profile_url: string | null; removed: boolean }>(
      "select id, slug, title, bio, published, parent_id, background_url, profile_url, removed_at is not null as removed from pages where id = $1 and owner_id = $2", [id, user.id]);
    if (!page) return null;
    const { rows: links } = await db.query<LinkRow>(
      "select id, label, url, hidden, platform, featured, section, removed_at is not null as removed from links where page_id = $1 order by position, created_at", [id]);
    const { rows: photos } = await db.query<PhotoRow>(
      "select id, url, caption, removed_at is not null as removed from photos where page_id = $1 order by position, created_at", [id]);
    const parent = page.parent_id
      ? (await db.query<{ id: string; slug: string; title: string }>("select id, slug, title from pages where id = $1", [page.parent_id])).rows[0] ?? null
      : null;
    const releases = page.parent_id
      ? []
      : (await db.query<{ id: string; title: string; published: boolean }>("select id, title, published from pages where parent_id = $1 order by created_at desc", [id])).rows;
    return { page, links, photos, parent, releases };
  });
  if (!data) notFound();
  const { page, links, photos, parent, releases } = data;
  const publicPath = parent ? `/${parent.slug}/${page.slug}` : `/${page.slug}`;
  const error = typeof sp.error === "string" ? sp.error : null;
  const groups = groupBySection(links);
  const headed = groups.filter((g) => g.name);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-3">
        <Link href={parent ? `/dashboard/pages/${parent.id}` : "/dashboard"} className="muted inline-flex items-center gap-1.5 self-start hover:underline">
          <Icon name="back" size={15} /> {parent ? parent.title : "My pages"}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{page.title}</h1>
          <span className={`chip ${page.published ? "bg-emerald-100 text-emerald-800" : "bg-zinc-200 text-zinc-700"}`}>{page.published ? "Published" : "Draft"}</span>
          {page.published && (
            <a className="btn btn-secondary ml-auto" href={publicPath} target="_blank" rel="noopener noreferrer"><Icon name="external" size={15} /> View {publicPath}</a>
          )}
        </div>
        {!page.published && <p className="muted">Only you can see this page. Tick “Published” and save to share it at {publicPath}{parent && " (the main page must be published too)"}.</p>}
        {page.removed && <p role="alert" className="rounded-xl border border-red-300 p-3 text-sm text-red-600">A moderator removed this page, so the public cannot see it.</p>}
      </div>

      <Panel id="links" title="Links" hint="Sites, profiles, groups, videos, shops: anything with a web address.">
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <datalist id="sections">{headed.map((g) => <option key={g.name} value={g.name!} />)}</datalist>
        <form action={addLink.bind(null, id)} className="card flex flex-col gap-3 border-violet-200 p-4 dark:border-violet-900">
          <h3 className="font-semibold">Add a link</h3>
          <LinkFields />
          <SubmitButton className="btn btn-primary self-start" pendingText="Adding…">Add link</SubmitButton>
        </form>

        {links.length === 0 && <p className="muted">No links yet. Add your first one above.</p>}
        {groups.map((g) => {
          const at = headed.findIndex((h) => h.name === g.name);
          return (
            <div key={g.name ?? ""} className="flex flex-col gap-2">
              {g.name && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500">{g.name}</h3>
                  <details key={g.name} className="text-sm">
                    <summary className="cursor-pointer text-violet-700 dark:text-violet-300">Rename</summary>
                    <form action={renameSection.bind(null, id, g.name)} className="mt-2 flex gap-2">
                      <input name="section" defaultValue={g.name} maxLength={40} aria-label={`New name for ${g.name}`} className="input" />
                      <button className="btn btn-secondary">Save</button>
                    </form>
                    <p className="muted mt-1">Leave empty to remove the heading and keep its links.</p>
                  </details>
                  <div className="ml-auto flex">
                    <IconButton action={moveSection.bind(null, id, g.name, "up")} icon="up" label={`Move section ${g.name} up`} disabled={at === 0} />
                    <IconButton action={moveSection.bind(null, id, g.name, "down")} icon="down" label={`Move section ${g.name} down`} disabled={at === headed.length - 1} />
                  </div>
                </div>
              )}
              <ul className="flex flex-col gap-2">
                {g.items.map((l, i) => <LinkItem key={l.id} link={l} pageId={id} first={i === 0} last={i === g.items.length - 1} />)}
              </ul>
            </div>
          );
        })}
      </Panel>

      <Panel title="Page details">
        <form action={updatePage.bind(null, id)} className="card flex flex-col gap-3 p-4">
          <label className="label">Title<input name="title" defaultValue={page.title} required maxLength={120} className="input" /></label>
          <label className="label">Short description<textarea name="bio" defaultValue={page.bio ?? ""} maxLength={500} rows={3} className="input" /></label>
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="published" defaultChecked={page.published} className="size-4 accent-violet-600" /> Published</label>
          <SubmitButton className="btn btn-primary self-start" pendingText="Saving…">Save</SubmitButton>
        </form>
      </Panel>

      <Panel title="Photos" hint="A gallery shown on your page. Only upload pictures you have the right to share.">
        <PhotoUploader pageId={id} free={Math.max(0, 24 - photos.length)} />
        {photos.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-3">
            {photos.map((f, i) => (
              <li key={f.id} className="card flex flex-col gap-2 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- own storage URL, preview only */}
                <img src={f.url} alt={f.caption ?? "Gallery photo"} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                {f.removed && <span className="chip self-start bg-red-100 text-red-700">Removed by a moderator</span>}
                <form action={updatePhoto.bind(null, id, f.id)} className="flex gap-1">
                  <input name="caption" defaultValue={f.caption ?? ""} placeholder="Caption" maxLength={120} aria-label="Caption" className="input" />
                  <button className="btn btn-secondary">Save</button>
                </form>
                <div className="flex items-center">
                  <IconButton action={movePhoto.bind(null, id, f.id, "up")} icon="back" label="Move earlier" disabled={i === 0} />
                  <IconButton action={movePhoto.bind(null, id, f.id, "down")} icon="arrow" label="Move later" disabled={i === photos.length - 1} />
                  <span className="ml-auto"><IconButton action={deletePhoto.bind(null, id, f.id)} icon="trash" label="Remove photo" /></span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Look">
        <div className="card flex flex-col gap-6 p-4">
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold">Picture</h3>
            <p className="muted">Square image shown above the name.</p>
            <ImageUploader kind="profile" pageId={id} current={page.profile_url} />
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold">Banner</h3>
            <ImageUploader kind="background" pageId={id} current={page.background_url} />
          </div>
        </div>
      </Panel>

      {!page.parent_id && (
        <Panel title="Pages inside this page" hint="Give an album, project, event or group its own set of links.">
          <Link href={`/dashboard/new?parent=${id}`} className="btn btn-secondary self-start"><Icon name="plus" /> New page inside</Link>
          {releases.length > 0 && (
            <ul className="flex flex-col gap-2">
              {releases.map((r) => (
                <li key={r.id}>
                  <Link href={`/dashboard/pages/${r.id}`} className="card flex items-center gap-3 px-4 py-3 font-semibold hover:border-violet-300">
                    <Icon name="layers" className="text-violet-600" /> <span className="min-w-0 flex-1 truncate">{r.title}</span>
                    <span className="muted">{r.published ? "Published" : "Draft"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      <details className="border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <summary className="cursor-pointer text-sm text-red-600">Delete this page</summary>
        <form action={deletePage.bind(null, id)} className="mt-3 flex flex-col items-start gap-2">
          <p className="muted">This removes the page{page.parent_id ? "" : ", the pages inside it"}, its links, photos and click counts. It cannot be undone.</p>
          <SubmitButton className="btn btn-danger" pendingText="Deleting…">Delete for good</SubmitButton>
        </form>
      </details>
    </div>
  );
}
