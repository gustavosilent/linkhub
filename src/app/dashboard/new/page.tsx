import { notFound } from "next/navigation";
import { z } from "zod";
import { DiscoveryFlow } from "@/components/DiscoveryFlow";
import { requireUser } from "@/lib/auth";
import { asUser } from "@/lib/db";

export const metadata = { title: "New page · LinkHub" };

export default async function NewPage({ searchParams }: PageProps<"/dashboard/new">) {
  const sp = await searchParams;
  const type = sp.type === "release" ? "release" : "artist";
  let parentId: string | null = null;
  let parentTitle: string | null = null;

  if (type === "release") {
    const { user } = await requireUser();
    const id = z.uuid().safeParse(sp.parent);
    if (!id.success) notFound();
    const parent = await asUser(user.id, async (db) => (await db.query<{ id: string; title: string }>(
      "select id, title from pages where id = $1 and owner_id = $2 and parent_id is null", [id.data, user.id])).rows[0]);
    if (!parent) notFound();
    parentId = parent.id;
    parentTitle = parent.title;
  } else {
    await requireUser();
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{type === "artist" ? "New artist page" : `New release for ${parentTitle}`}</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Search by name across Deezer, Apple Music and MusicBrainz. Pick your profile and we find your other platforms for you to review.
      </p>
      <DiscoveryFlow type={type} parentId={parentId} parentTitle={parentTitle} />
    </div>
  );
}
