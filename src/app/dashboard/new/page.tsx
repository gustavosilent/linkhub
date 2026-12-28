import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { DiscoveryFlow } from "@/components/DiscoveryFlow";
import { NewPageForm } from "@/components/NewPageForm";
import { requireUser } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { siteUrl } from "@/lib/env";

export const metadata = { title: "New page · LinkHub" };

export default async function NewPage({ searchParams }: PageProps<"/dashboard/new">) {
  const sp = await searchParams;
  const { user } = await requireUser();
  const music = sp.import === "music";
  let parent: { id: string; slug: string; title: string } | null = null;

  if (sp.parent !== undefined) {
    const id = z.uuid().safeParse(sp.parent);
    if (!id.success) notFound();
    parent = (await asUser(user.id, async (db) => (await db.query<{ id: string; slug: string; title: string }>(
      "select id, slug, title from pages where id = $1 and owner_id = $2 and parent_id is null", [id.data, user.id])).rows[0])) ?? null;
    if (!parent) notFound();
  }
  const prefix = `${siteUrl().replace(/^https?:\/\//, "")}/${parent ? `${parent.slug}/` : ""}`;
  const query = parent ? `parent=${parent.id}&` : "";

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{parent ? `New page inside ${parent.title}` : "New page"}</h1>
      {music ? (
        <>
          <p className="muted">
            Search by name across Deezer, Apple Music and MusicBrainz. Pick your profile and we find your other platforms for you to review.{" "}
            <Link href={`/dashboard/new?${query}`} className="text-violet-700 underline dark:text-violet-300">Start blank instead</Link>
          </p>
          <DiscoveryFlow type={parent ? "release" : "artist"} parentId={parent?.id ?? null} parentTitle={parent?.title ?? null} />
        </>
      ) : (
        <>
          <NewPageForm parentId={parent?.id ?? null} prefix={prefix} />
          <p className="muted">
            Making a page about music?{" "}
            <Link href={`/dashboard/new?${query}import=music`} className="text-violet-700 underline dark:text-violet-300">Find your streaming links automatically</Link>
          </p>
        </>
      )}
    </div>
  );
}
