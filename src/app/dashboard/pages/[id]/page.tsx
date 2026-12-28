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
import { asUser } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { groupBySection } from "@/lib/sections";
import {
  addLink, deleteLink, deletePage, deletePhoto, moveLink, movePhoto, moveSection, renameSection,
  toggleFeatured, toggleLinkHidden, togglePublished, updateLink, updatePage, updatePhoto,
} from "../../actions";

export const metadata = { title: "Edit" };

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
        className={`icon-btn ${active ? "border-[#FF2A1F] bg-[#FF2A1F] text-[#F4F2EE] hover:border-[#FF2A1F] hover:text-[#F4F2EE]" : ""}`}
        disabled={disabled}
        aria-label={label}
        title={label}
      >
        <Icon name={icon} size={14} />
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
    <li
      data-link={l.label}
      className={`border-b border-[var(--line)] bg-[var(--surface)] px-4 py-3.5 transition ${
        l.featured ? "border-l-2 border-l-[#FF2A1F]" : ""
      }`}
    >
      <div className="flex flex-wrap items-center gap-3.5">
        <PlatformIcon platform={l.platform} size={36} />
        <div className={`min-w-0 flex-1 basis-40 ${l.hidden ? "opacity-45" : ""}`}>
          <p className="flex flex-wrap items-center gap-2 font-mono text-sm font-semibold text-[#F4F2EE]">
            <span className="truncate">{l.label}</span>
            {l.featured && (
              <span className="border border-[#FF2A1F] bg-[#FF2A1F] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[#F4F2EE]">
                FEATURED
              </span>
            )}
            {l.hidden && <span className="tag">HIDDEN</span>}
            {l.removed && <span className="border border-[#FF2A1F] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#FF2A1F]">REMOVED</span>}
          </p>
          <p className="truncate font-mono text-[11px] text-[var(--ink-muted)]">{l.url}</p>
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

      <details key={`${l.label}|${l.url}|${l.platform}|${l.section}`} className="group mt-2.5 pl-0 sm:pl-[50px]">
        <summary className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] hover:text-[#F4F2EE]">
          EDIT / DELETE
        </summary>
        <div className="mt-4 border-t border-[var(--line)] pt-4">
          <LinkComposer
            id={`edit-${l.id}`}
            action={updateLink.bind(null, l.id, pageId)}
            link={l}
            existingSections={existingSections}
            submitLabel="SAVE LINK"
            pendingText="SAVING…"
          />
        </div>
        <form action={deleteLink.bind(null, l.id)} className="mt-4 border-t border-[var(--line)] pt-3">
          <button className="cursor-pointer font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#FF2A1F] hover:underline">
            DELETE LINK &amp; HISTORY
          </button>
        </form>
      </details>
    </li>
  );
}

function Panel({
  id,
  num,
  title,
  children,
}: {
  id?: string;
  num: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="flex scroll-mt-16 flex-col gap-5">
      <div className="border-b border-[var(--line)] pb-3">
        <h2 className="kicker">
          <span className="text-[#FF2A1F]">{num}</span>
          <span className="mx-1.5 text-[var(--ink-dim)]">/</span>
          <span className="text-[#F4F2EE]">{title}</span>
        </h2>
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
  const groups = groupBySection(links);
  const headed = groups.filter((g) => g.name);
  const existingSections = headed.map((g) => g.name!);

  return (
    <div className="flex flex-col gap-12">
      {/* Top Header Band */}
      <div className="flex flex-col gap-6 border-b border-[var(--line)] pb-8">
        <Link
          href={parent ? `/dashboard/pages/${parent.id}` : "/dashboard"}
          className="kicker self-start hover:text-[#F4F2EE]"
        >
          ← {parent ? parent.title : "HUB"}
        </Link>

        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-start gap-4">
            {page.profile_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- own storage URL
              <img src={page.profile_url} alt="" className="size-14 shrink-0 border border-[var(--line-strong)] object-cover" />
            ) : (
              <span
                aria-hidden="true"
                className="flex size-14 shrink-0 items-center justify-center border border-[var(--line-strong)] bg-[var(--surface-2)] font-display text-2xl font-black uppercase text-[#F4F2EE]"
              >
                {Array.from(page.title)[0]?.toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <span className="kicker">
                  <span className={page.published ? "text-[#22C55E]" : "text-[var(--ink-dim)]"}>●</span>{" "}
                  {page.published ? "LIVE" : "DRAFT"}
                </span>
                <span className="font-mono text-xs text-[var(--ink-muted)]">{publicPath}</span>
              </div>
              <h1 className="poster mt-1 break-words text-4xl sm:text-5xl">{page.title}</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CopyLinkButton value={fullPublicUrl} />
            <form action={togglePublished.bind(null, id)}>
              <button type="submit" className={`btn btn-sm ${page.published ? "btn-secondary" : "btn-primary"}`}>
                {page.published ? "SET DRAFT" : "PUBLISH"}
              </button>
            </form>
            {page.published && (
              <a className="btn btn-secondary btn-sm" href={publicPath} target="_blank" rel="noopener noreferrer">
                VIEW ↗
              </a>
            )}
          </div>
        </div>

        {page.removed && (
          <p role="alert" className="border border-[#FF2A1F] bg-[#FF2A1F]/10 p-3 font-mono text-xs uppercase text-[#FF2A1F]">
            REMOVED BY MODERATOR — NOT PUBLICLY VISIBLE.
          </p>
        )}

        {/* Section Jump Nav */}
        <nav aria-label="Editor sections" className="flex flex-wrap gap-x-5 gap-y-2 pt-1 font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">
          <a href="#links" className="text-[#F4F2EE] hover:text-[#FF2A1F]">
            <span className="text-[#FF2A1F]">01</span> LINKS ({links.length})
          </a>
          <a href="#details" className="text-[var(--ink-muted)] hover:text-[#F4F2EE]">
            02 DETAILS
          </a>
          <a href="#photos" className="text-[var(--ink-muted)] hover:text-[#F4F2EE]">
            03 PHOTOS ({photos.length}/24)
          </a>
          <a href="#media" className="text-[var(--ink-muted)] hover:text-[#F4F2EE]">
            04 MEDIA
          </a>
          {!page.parent_id && (
            <a href="#subpages" className="text-[var(--ink-muted)] hover:text-[#F4F2EE]">
              05 SUB-PAGES ({releases.length})
            </a>
          )}
        </nav>
      </div>

      {/* 01 / Links */}
      <Panel id="links" num="01" title="LINKS & CATEGORIES">
        {error && (
          <p role="alert" className="border border-[#FF2A1F] bg-[#FF2A1F]/10 px-3 py-2 font-mono text-xs text-[#FF2A1F]">
            {error}
          </p>
        )}

        <div id="add-link" className="frame scroll-mt-16 p-5 sm:p-6">
          <p className="kicker mb-4 text-[#F4F2EE]">+ ADD LINK</p>
          <LinkComposer
            key={`add-${links.length}`}
            id="add-link-form"
            action={addLink.bind(null, id)}
            existingSections={existingSections}
            submitLabel="ADD LINK +"
            pendingText="ADDING…"
          />
        </div>

        {links.length === 0 && (
          <div className="border border-dashed border-[var(--line-strong)] p-8 text-center font-mono text-xs text-[var(--ink-muted)]">
            NO LINKS YET. PASTE ONE ABOVE.
          </div>
        )}

        <div className="flex flex-col gap-8">
          {groups.map((g, gi) => {
            const at = headed.findIndex((h) => h.name === g.name);
            return (
              <div key={g.name ?? "__ungrouped"} className="flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-strong)] pb-2">
                  <div className="flex items-center gap-3">
                    <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#F4F2EE]">
                      <span className="text-[#FF2A1F]">{String(gi + 1).padStart(2, "0")}</span>
                      <span className="mx-1.5 text-[var(--ink-dim)]">/</span>
                      {g.name ?? "TOP / UNCATEGORIZED"}
                      <span className="ml-2 text-[var(--ink-dim)]">[{g.items.length}]</span>
                    </h3>
                    {g.name && (
                      <details key={g.name} className="text-xs">
                        <summary className="cursor-pointer font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)] hover:text-[#F4F2EE]">
                          RENAME
                        </summary>
                        <form action={renameSection.bind(null, id, g.name)} className="mt-2 flex gap-2">
                          <input
                            name="section"
                            defaultValue={g.name}
                            maxLength={40}
                            aria-label={`New name for ${g.name}`}
                            className="input py-1.5 sm:text-xs"
                          />
                          <button className="btn btn-secondary btn-sm">SAVE</button>
                        </form>
                      </details>
                    )}
                  </div>
                  {g.name && (
                    <div className="flex">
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
                  )}
                </div>
                <ul className="border-x border-[var(--line)]">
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

      {/* 02 / Details */}
      <Panel id="details" num="02" title="PROFILE DETAILS">
        <form action={updatePage.bind(null, id)} className="frame flex flex-col gap-5 p-6">
          <label className="label">
            DISPLAY TITLE
            <input name="title" defaultValue={page.title} required maxLength={120} className="input" />
          </label>
          <label className="label">
            BIO
            <textarea name="bio" defaultValue={page.bio ?? ""} maxLength={500} rows={3} className="input" />
          </label>
          <label className="flex cursor-pointer items-center gap-3 font-mono text-xs uppercase tracking-[0.1em] text-[#F4F2EE]">
            <input type="checkbox" name="published" defaultChecked={page.published} className="size-4 accent-[#FF2A1F]" />
            PUBLISHED ({publicPath})
          </label>
          <SubmitButton className="btn btn-primary self-start" pendingText="SAVING…">
            SAVE PROFILE
          </SubmitButton>
        </form>
      </Panel>

      {/* 03 / Photos */}
      <Panel id="photos" num="03" title="CONTACT SHEET">
        <PhotoUploader pageId={id} free={Math.max(0, 24 - photos.length)} />
        {photos.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-3">
            {photos.map((f, i) => (
              <li key={f.id} className="frame flex flex-col gap-2.5 p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element -- own storage URL, preview only */}
                <img src={f.url} alt={f.caption ?? "Gallery photo"} loading="lazy" className="aspect-square w-full object-cover" />
                {f.removed && <span className="border border-[#FF2A1F] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#FF2A1F]">REMOVED</span>}
                <form action={updatePhoto.bind(null, id, f.id)} className="flex gap-1.5">
                  <input name="caption" defaultValue={f.caption ?? ""} placeholder="Caption" maxLength={120} aria-label="Caption" className="input py-1.5 sm:text-xs" />
                  <button className="btn btn-secondary btn-sm">SAVE</button>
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

      {/* 04 / Media */}
      <Panel id="media" num="04" title="PROFILE & BANNER">
        <div className="frame grid gap-8 p-6 sm:grid-cols-[auto_1fr]">
          <div className="flex flex-col gap-2.5">
            <h3 className="kicker text-[#F4F2EE]">PICTURE</h3>
            <ImageUploader kind="profile" pageId={id} current={page.profile_url} />
          </div>
          <div className="flex flex-col gap-2.5">
            <h3 className="kicker text-[#F4F2EE]">BANNER</h3>
            <ImageUploader kind="background" pageId={id} current={page.background_url} />
          </div>
        </div>
      </Panel>

      {/* 05 / Sub-pages */}
      {!page.parent_id && (
        <Panel id="subpages" num="05" title="SUB-PAGES">
          <Link href={`/dashboard/new?parent=${id}`} className="btn btn-secondary self-start">
            + NEW SUB-PAGE
          </Link>
          {releases.length > 0 && (
            <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
              {releases.map((r) => (
                <li key={r.id}>
                  <Link href={`/dashboard/pages/${r.id}`} className="flex items-center justify-between gap-4 py-3.5 transition hover:bg-[var(--surface)]">
                    <div className="min-w-0">
                      <p className="truncate font-display text-lg font-extrabold uppercase">{r.title}</p>
                      <p className="truncate font-mono text-xs text-[var(--ink-muted)]">/{page.slug}/{r.slug}</p>
                    </div>
                    <span className="tag">{r.published ? "LIVE" : "DRAFT"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {/* Danger Zone */}
      <details className="border border-[#FF2A1F]/60 bg-[#FF2A1F]/5 p-5">
        <summary className="cursor-pointer font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FF2A1F]">
          DELETE THIS HUB
        </summary>
        <form action={deletePage.bind(null, id)} className="mt-4 flex flex-col items-start gap-3">
          <p className="font-mono text-xs text-[var(--ink-muted)]">
            Permanently deletes this page{page.parent_id ? "" : ", its sub-pages"}, links, photos, and clicks.
          </p>
          <SubmitButton className="btn btn-danger btn-sm" pendingText="DELETING…">
            DELETE PERMANENTLY
          </SubmitButton>
        </form>
      </details>
    </div>
  );
}
