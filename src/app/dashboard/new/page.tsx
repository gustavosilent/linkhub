import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { DiscoveryFlow } from "@/components/DiscoveryFlow";
import { Icon } from "@/components/Icon";
import { NewPageForm } from "@/components/NewPageForm";
import { requireUser } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { siteUrl } from "@/lib/env";

export const metadata = { title: "New Hub · LinkHub" };

export default async function NewPage({ searchParams }: PageProps<"/dashboard/new">) {
  const sp = await searchParams;
  const { user } = await requireUser();
  const music = sp.import === "music";
  let parent: { id: string; slug: string; title: string } | null = null;

  if (sp.parent !== undefined) {
    const id = z.uuid().safeParse(sp.parent);
    if (!id.success) notFound();
    parent =
      (await asUser(user.id, async (db) =>
        (
          await db.query<{ id: string; slug: string; title: string }>(
            "select id, slug, title from pages where id = $1 and owner_id = $2 and parent_id is null",
            [id.data, user.id],
          )
        ).rows[0],
      )) ?? null;
    if (!parent) notFound();
  }
  const prefix = `${siteUrl().replace(/^https?:\/\//, "")}/${parent ? `${parent.slug}/` : ""}`;
  const query = parent ? `parent=${parent.id}&` : "";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          href={parent ? `/dashboard/pages/${parent.id}` : "/dashboard"}
          className="muted inline-flex items-center gap-1.5 self-start hover:text-[var(--ink)] hover:underline"
        >
          <Icon name="back" size={14} /> {parent ? `Back to ${parent.title}` : "Back to My Hub"}
        </Link>
        <h1 className="heading text-3xl font-extrabold">
          {parent ? `New sub-page inside ${parent.title}` : "Create a new LinkHub"}
        </h1>
        <p className="muted max-w-xl">
          {parent
            ? "Give an album, project, event, or release its own dedicated address and link set."
            : "Claim a clean address for your links, then organize everything by category."}
        </p>
      </div>

      {/* Mode switcher */}
      <div className="inline-flex self-start rounded-full border border-[var(--border)] bg-[var(--surface-muted)] p-1">
        <Link
          href={`/dashboard/new${parent ? `?parent=${parent.id}` : ""}`}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${
            !music
              ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
              : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
          }`}
        >
          <Icon name="globe" size={15} /> Create General Hub
        </Link>
        <Link
          href={`/dashboard/new?${query}import=music`}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${
            music
              ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
              : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
          }`}
        >
          <Icon name="music" size={15} /> Auto-Discover Music Links
        </Link>
      </div>

      {music ? (
        <div className="flex flex-col gap-4">
          <p className="muted max-w-2xl">
            Search across Deezer, Apple Music, and MusicBrainz — or paste a public artist/album link. Pick your profile and we&rsquo;ll gather your other streaming links to review.
          </p>
          <DiscoveryFlow
            type={parent ? "release" : "artist"}
            parentId={parent?.id ?? null}
            parentTitle={parent?.title ?? null}
          />
        </div>
      ) : (
        <NewPageForm parentId={parent?.id ?? null} prefix={prefix} />
      )}
    </div>
  );
}
