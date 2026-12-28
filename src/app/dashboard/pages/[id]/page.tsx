import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { Icon, type IconName } from "@/components/Icon";
import { ImageUploader } from "@/components/ImageUploader";
import { LinkComposer } from "@/components/LinkComposer";
import { PhotoUploader } from "@/components/PhotoUploader";
import { PlatformIcon } from "@/components/PlatformIcon";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/auth";
import { matchCategoryByName } from "@/lib/categories";
import { asUser } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { groupBySection } from "@/lib/sections";
import {
  addLink, deleteLink, deletePage, deletePhoto, moveLink, movePhoto, moveSection, renameSection,
  toggleFeatured, toggleLinkHidden, togglePublished, updateLink, updatePage, updatePhoto,
} from "../../actions";

export const metadata = { title: "Edit Hub · LinkHub" };

interface LinkRow {
  id: string;
  label: string;
  url: string;
  hidden: boolean;
  platform: string;
  featured: boolean;
  removed: boolean;
  section: string | null;
}
interface PhotoRow {
  id: string;
  url: string;
  caption: string | null;
  removed: boolean;
}

function IconButton({
  action,
  icon,
  label,
  disabled,
  active,
}: {
  action: () => Promise<void>;
  icon: IconName;
  label: string;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <form action={action}>
      <button
        className={`icon-btn ${active ? "bg-[var(--amber-soft)] text-amber-600 hover:bg-[var(--amber-soft)] hover:text-amber-700 dark:text-amber-400" : ""}`}
        disabled={disabled}
        aria-label={label}
        title={label}
      >
        <Icon name={icon} size={17} />
      </button>
    </form>
  );
}

function LinkItem({
  link: l,
  pageId,
  existingSections,
  first,
  last,
}: {
  link: LinkRow;
  pageId: string;
  existingSections: string[];
  first: boolean;
  last: boolean;
}) {
  return (
    <li data-link={l.label} className={`card p-3.5 transition ${l.featured ? "border-amber-400/60 bg-amber-50/40 dark:border-amber-500/40 dark:bg-amber-950/15" : ""}`}>
      <div className="flex flex-wrap items-center gap-3">
        <PlatformIcon platform={l.platform} size={42} />
        <div className={`min-w-0 flex-1 basis-40 ${l.hidden ? "opacity-55" : ""}`}>
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <span className="truncate">{l.label}</span>
            {l.featured && (
              <span className="chip bg-[var(--amber-soft)] text-amber-800 dark:text-amber-300">
                <Icon name="starFilled" size={11} /> Featured
              </span>
            )}
            {l.hidden && <span className="chip bg-[var(--surface-muted)] text-[var(--ink-muted)]">Hidden</span>}
            {l.removed && <span className="chip bg-[var(--danger-soft)] text-[var(--danger)]">Removed by moderator</span>}
          </p>
          <p className="truncate font-mono text-xs text-[var(--ink-muted)]">{l.url}</p>
        </div>
        <div className="ml-auto flex items-center gap-0.5">
          <IconButton action={moveLink.bind(null, l.id, "up")} icon="up" label="Move up" disabled={first} />
          <IconButton action={moveLink.bind(null, l.id, "down")} icon="down" label="Move down" disabled={last} />
          <IconButton
            action={toggleFeatured.bind(null, l.id)}
            icon={l.featured ? "starFilled" : "star"}
            label={l.featured ? "Stop featuring" : "Feature at the top"}
            disabled={l.hidden && !l.featured}
            active={l.featured}
          />
          <IconButton
            action={toggleLinkHidden.bind(null, l.id)}
            icon={l.hidden ? "eyeOff" : "eye"}
            label={l.hidden ? "Show link" : "Hide link"}
          />
        </div>
      </div>

      {/* Keyed by content, so a saved edit comes back closed with the new values. */}
      <details key={`${l.label}|${l.url}|${l.platform}|${l.section}`} className="group mt-3 border-t border-[var(--border)]/70 pt-2.5">
        <summary className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:underline">
          <Icon name="edit" size={13} /> Edit details or remove
        </summary>
        <div className="mt-4">
          <LinkComposer
            action={updateLink.bind(null, l.id, pageId)}
            link={l}
            existingSections={existingSections}
            submitLabel="Save changes"
            pendingText="Saving…"
          />
        </div>
        <form action={deleteLink.bind(null, l.id)} className="mt-4 border-t border-[var(--border)] pt-3">
          <button className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[var(--danger)] hover:underline">
            <Icon name="trash" size={14} /> Remove this link and its click history
          </button>
        </form>
      </details>
    </li>
  );
}

function Panel({
  id,
  title,
  hint,
  icon,
  children,
}: {
  id?: string;
  title: string;
  hint?: string;
  icon: IconName;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="flex scroll-mt-20 flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
          <Icon name={icon} size={18} />
        </span>
        <div>
          <h2 className="heading text-xl font-bold">{title}</h2>
          {hint && <p className="muted">{hint}</p>}
        </div>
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
    const {
      rows: [page],
    } = await db.query<{
      id: string;
      slug: string;
      title: string;
      bio: string | null;
      published: boolean;
      parent_id: string | null;
      background_url: string | null;
      profile_url: string | null;
      removed: boolean;
    }>(
      "select id, slug, title, bio, published, parent_id, background_url, profile_url, removed_at is not null as removed from pages where id = $1 and owner_id = $2",
      [id, user.id],
    );
    if (!page) return null;
    const { rows: links } = await db.query<LinkRow>(
      "select id, label, url, hidden, platform, featured, section, removed_at is not null as removed from links where page_id = $1 order by position, created_at",
      [id],
    );
    const { rows: photos } = await db.query<PhotoRow>(
      "select id, url, caption, removed_at is not null as removed from photos where page_id = $1 order by position, created_at",
      [id],
    );
    const parent = page.parent_id
      ? (
          await db.query<{ id: string; slug: string; title: string }>(
            "select id, slug, title from pages where id = $1",
            [page.parent_id],
          )
        ).rows[0] ?? null
      : null;
    const releases = page.parent_id
      ? []
      : (
          await db.query<{ id: string; slug: string; title: string; published: boolean }>(
            "select id, slug, title, published from pages where parent_id = $1 order by created_at desc",
            [id],
          )
        ).rows;
    return { page, links, photos, parent, releases };
  });
  if (!data) notFound();
  const { page, links, photos, parent, releases } = data;
  const publicPath = parent ? `/${parent.slug}/${page.slug}` : `/${page.slug}`;
  const fullPublicUrl = `${siteUrl()}${publicPath}`;
  const error = typeof sp.error === "string" ? sp.error : null;
  const welcome = sp.welcome === "1" || links.length === 0;
  const groups = groupBySection(links);
  const headed = groups.filter((g) => g.name);
  const existingSections = headed.map((g) => g.name!);

  return (
    <div className="flex flex-col gap-9">
      {/* Studio Header Card */}
      <div className="flex flex-col gap-4">
        <Link
          href={parent ? `/dashboard/pages/${parent.id}` : "/dashboard"}
          className="muted inline-flex items-center gap-1.5 self-start hover:text-[var(--ink)] hover:underline"
        >
          <Icon name="back" size={14} /> {parent ? `Back to ${parent.title}` : "Back to My Hub"}
        </Link>

        <div className="card flex flex-wrap items-center gap-4 p-5 sm:p-6">
          {page.profile_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- own storage URL
            <img src={page.profile_url} alt="" className="size-14 shrink-0 rounded-2xl object-cover ring-2 ring-[var(--border)]" />
          ) : (
            <span
              aria-hidden="true"
              className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e04f2f] to-[#f59e0b] font-display text-2xl font-extrabold text-white"
            >
              {Array.from(page.title)[0]?.toUpperCase()}
            </span>
          )}

          <div className="min-w-0 flex-1 basis-52">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="heading truncate text-2xl font-extrabold">{page.title}</h1>
              <span
                className={`chip ${
                  page.published
                    ? "bg-[var(--teal-soft)] text-[var(--teal)]"
                    : "bg-[var(--surface-muted)] text-[var(--ink-muted)]"
                }`}
              >
                <span className={`size-1.5 rounded-full ${page.published ? "bg-[var(--teal)]" : "bg-[var(--ink-muted)]"}`} />
                {page.published ? "Published" : "Draft"}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-[var(--ink-muted)]">{publicPath}</span>
              <CopyLinkButton value={fullPublicUrl} label="Copy URL" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <form action={togglePublished.bind(null, id)}>
              <button type="submit" className={`btn btn-sm ${page.published ? "btn-secondary" : "btn-primary"}`}>
                <Icon name={page.published ? "eyeOff" : "globe"} size={14} />
                {page.published ? "Set to Draft" : "Publish Hub"}
              </button>
            </form>
            {page.published && (
              <a className="btn btn-secondary btn-sm" href={publicPath} target="_blank" rel="noopener noreferrer">
                <Icon name="external" size={14} /> View live
              </a>
            )}
          </div>
        </div>

        {!page.published && (
          <p className="muted flex items-center gap-2 text-xs">
            <Icon name="lock" size={13} /> Only you can see this draft. Click <strong>Publish Hub</strong> when ready to share {publicPath}
            {parent && " (the parent hub must be published too)"}.
          </p>
        )}
        {page.removed && (
          <p role="alert" className="rounded-xl border border-red-300/70 bg-[var(--danger-soft)] p-3.5 text-sm font-medium text-[var(--danger)]">
            A moderator removed this page, so the public cannot see it.
          </p>
        )}

        {/* First-time setup checklist banner */}
        {welcome && (
          <div className="rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent-soft)]/70 p-4 sm:p-5">
            <p className="flex items-center gap-2 font-display text-base font-bold text-[var(--accent-ink)]">
              <Icon name="sparkles" size={17} /> Your hub is ready — let&rsquo;s fill it up!
            </p>
            <ol className="mt-2.5 grid gap-2 text-xs font-medium text-[var(--ink)] sm:grid-cols-3">
              <li className="flex items-center gap-2 rounded-xl bg-[var(--surface)]/80 px-3 py-2">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-[10px] font-bold text-white">1</span>
                Paste links below &amp; pick categories
              </li>
              <li className="flex items-center gap-2 rounded-xl bg-[var(--surface)]/80 px-3 py-2">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--surface-muted)] font-mono text-[10px] font-bold text-[var(--ink-muted)]">2</span>
                Add your picture, banner &amp; bio
              </li>
              <li className="flex items-center gap-2 rounded-xl bg-[var(--surface)]/80 px-3 py-2">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--surface-muted)] font-mono text-[10px] font-bold text-[var(--ink-muted)]">3</span>
                Hit Publish Hub to go live
              </li>
            </ol>
          </div>
        )}

        {/* Quick Section Jump Bar */}
        <nav aria-label="Editor sections" className="flex flex-wrap gap-2">
          <a href="#links" className="chip border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[var(--ink)] hover:border-[var(--border-strong)]">
            <Icon name="link" size={12} /> Links ({links.length})
          </a>
          <a href="#details" className="chip border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[var(--ink)] hover:border-[var(--border-strong)]">
            <Icon name="edit" size={12} /> Profile &amp; Bio
          </a>
          <a href="#photos" className="chip border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[var(--ink)] hover:border-[var(--border-strong)]">
            <Icon name="photo" size={12} /> Photos ({photos.length}/24)
          </a>
          <a href="#look" className="chip border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[var(--ink)] hover:border-[var(--border-strong)]">
            <Icon name="sparkles" size={12} /> Appearance
          </a>
          {!page.parent_id && (
            <a href="#subpages" className="chip border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[var(--ink)] hover:border-[var(--border-strong)]">
              <Icon name="layers" size={12} /> Sub-pages ({releases.length})
            </a>
          )}
        </nav>
      </div>

      {/* Links Workspace */}
      <Panel
        id="links"
        icon="link"
        title="Links & Categories"
        hint="Paste any URL — we detect the platform automatically and suggest the right category."
      >
        {error && (
          <p role="alert" className="rounded-xl border border-red-300/60 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger)]">
            {error}
          </p>
        )}

        <div id="add-link" className="card scroll-mt-20 border-[var(--accent)]/30 p-5 sm:p-6">
          <h3 className="mb-4 flex items-center gap-2 font-display text-lg font-bold">
            <Icon name="plus" size={17} className="text-[var(--accent)]" />
            Add any link — Music, Socials, Projects &amp; more
          </h3>
          <LinkComposer
            action={addLink.bind(null, id)}
            existingSections={existingSections}
            submitLabel="Add to hub"
            pendingText="Adding…"
          />
        </div>

        {links.length === 0 && (
          <div className="card-muted p-8 text-center">
            <p className="font-semibold">No links added yet</p>
            <p className="muted mt-1">Paste your first project, music profile, or social link above to get started.</p>
          </div>
        )}

        <div className="flex flex-col gap-6">
          {groups.map((g) => {
            const at = headed.findIndex((h) => h.name === g.name);
            const cat = matchCategoryByName(g.name);
            return (
              <div key={g.name ?? "__ungrouped"} className="flex flex-col gap-2.5">
                {g.name ? (
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <span
                      className={`chip px-3 py-1 ${cat ? `${cat.accentBg} ${cat.accentText}` : "bg-[var(--surface-muted)] text-[var(--ink)]"}`}
                    >
                      <Icon name={cat?.icon ?? "layers"} size={13} />
                      <span className="uppercase tracking-wider">{g.name}</span>
                      <span className="ml-1 font-mono opacity-70">{g.items.length}</span>
                    </span>
                    <details key={g.name} className="text-xs">
                      <summary className="cursor-pointer font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]">
                        Rename
                      </summary>
                      <form action={renameSection.bind(null, id, g.name)} className="mt-2 flex gap-2">
                        <input
                          name="section"
                          defaultValue={g.name}
                          maxLength={40}
                          aria-label={`New name for ${g.name}`}
                          className="input py-1.5 text-xs"
                        />
                        <button className="btn btn-secondary btn-sm">Save</button>
                      </form>
                      <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                        Leave blank to remove heading and keep links.
                      </p>
                    </details>
                    <div className="ml-auto flex">
                      <IconButton
                        action={moveSection.bind(null, id, g.name, "up")}
                        icon="up"
                        label={`Move category ${g.name} up`}
                        disabled={at === 0}
                      />
                      <IconButton
                        action={moveSection.bind(null, id, g.name, "down")}
                        icon="down"
                        label={`Move category ${g.name} down`}
                        disabled={at === headed.length - 1}
                      />
                    </div>
                  </div>
                ) : (
                  headed.length > 0 && (
                    <p className="pt-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Top / Uncategorized ({g.items.length})
                    </p>
                  )
                )}
                <ul className="flex flex-col gap-2.5">
                  {g.items.map((l, i) => (
                    <LinkItem
                      key={l.id}
                      link={l}
                      pageId={id}
                      existingSections={existingSections}
                      first={i === 0}
                      last={i === g.items.length - 1}
                    />
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </Panel>

      {/* Profile Details */}
      <Panel id="details" icon="edit" title="Profile & Bio" hint="Shown right at the top of your public LinkHub.">
        <form action={updatePage.bind(null, id)} className="card flex flex-col gap-4 p-5 sm:p-6">
          <label className="label">
            Display title
            <input name="title" defaultValue={page.title} required maxLength={120} className="input" />
          </label>
          <label className="label">
            Short bio
            <textarea name="bio" defaultValue={page.bio ?? ""} maxLength={500} rows={3} placeholder="Tell visitors what you make, build, or share." className="input" />
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2.5 text-sm font-semibold">
            <input type="checkbox" name="published" defaultChecked={page.published} className="size-4 accent-[var(--accent)]" />
            Published (visible to everyone at {publicPath})
          </label>
          <SubmitButton className="btn btn-primary self-start" pendingText="Saving…">
            Save profile
          </SubmitButton>
        </form>
      </Panel>

      {/* Photos */}
      <Panel id="photos" icon="photo" title="Photo Gallery" hint="Showcase up to 24 images right on your hub. Only upload pictures you own.">
        <PhotoUploader pageId={id} free={Math.max(0, 24 - photos.length)} />
        {photos.length > 0 && (
          <ul className="grid gap-3.5 sm:grid-cols-3">
            {photos.map((f, i) => (
              <li key={f.id} className="card flex flex-col gap-2.5 p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element -- own storage URL, preview only */}
                <img src={f.url} alt={f.caption ?? "Gallery photo"} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                {f.removed && <span className="chip self-start bg-[var(--danger-soft)] text-[var(--danger)]">Removed by moderator</span>}
                <form action={updatePhoto.bind(null, id, f.id)} className="flex gap-1.5">
                  <input name="caption" defaultValue={f.caption ?? ""} placeholder="Caption" maxLength={120} aria-label="Caption" className="input py-1.5 text-xs" />
                  <button className="btn btn-secondary btn-sm">Save</button>
                </form>
                <div className="flex items-center">
                  <IconButton action={movePhoto.bind(null, id, f.id, "up")} icon="back" label="Move earlier" disabled={i === 0} />
                  <IconButton action={movePhoto.bind(null, id, f.id, "down")} icon="arrow" label="Move later" disabled={i === photos.length - 1} />
                  <span className="ml-auto">
                    <IconButton action={deletePhoto.bind(null, id, f.id)} icon="trash" label="Remove photo" />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* Appearance */}
      <Panel id="look" icon="sparkles" title="Appearance" hint="Personalize the picture and banner visitors see first.">
        <div className="card grid gap-6 p-5 sm:grid-cols-[auto_1fr] sm:p-6">
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold">Profile picture</h3>
            <p className="muted text-xs">Square avatar above your name.</p>
            <ImageUploader kind="profile" pageId={id} current={page.profile_url} />
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold">Header banner</h3>
            <p className="muted text-xs">Landscape image behind your avatar.</p>
            <ImageUploader kind="background" pageId={id} current={page.background_url} />
          </div>
        </div>
      </Panel>

      {/* Sub-pages */}
      {!page.parent_id && (
        <Panel id="subpages" icon="layers" title="Sub-pages inside this hub" hint="Give a specific album, project, event, or group its own set of links.">
          <Link href={`/dashboard/new?parent=${id}`} className="btn btn-secondary self-start">
            <Icon name="plus" size={15} /> Create sub-page
          </Link>
          {releases.length > 0 && (
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {releases.map((r) => (
                <li key={r.id}>
                  <Link href={`/dashboard/pages/${r.id}`} className="card flex items-center gap-3 px-4 py-3.5 transition hover:border-[var(--border-strong)]">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
                      <Icon name="layers" size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{r.title}</p>
                      <p className="truncate font-mono text-xs text-[var(--ink-muted)]">/{page.slug}/{r.slug}</p>
                    </div>
                    <span className={`chip ${r.published ? "bg-[var(--teal-soft)] text-[var(--teal)]" : "bg-[var(--surface-muted)] text-[var(--ink-muted)]"}`}>
                      {r.published ? "Live" : "Draft"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {/* Danger Zone */}
      <details className="rounded-2xl border border-red-300/50 bg-[var(--danger-soft)]/30 p-5">
        <summary className="cursor-pointer text-sm font-semibold text-[var(--danger)]">
          Danger zone — delete this hub
        </summary>
        <form action={deletePage.bind(null, id)} className="mt-3 flex flex-col items-start gap-3">
          <p className="muted">
            This permanently deletes this page{page.parent_id ? "" : ", all sub-pages inside it"}, its links, photos, and click history. This cannot be undone.
          </p>
          <SubmitButton className="btn btn-danger btn-sm" pendingText="Deleting…">
            Delete permanently
          </SubmitButton>
        </form>
      </details>
    </div>
  );
}
