import { notFound } from "next/navigation";
import { z } from "zod";
import { DiscoveryFlow } from "@/components/DiscoveryFlow";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "New page · LinkHub" };

export default async function NewPage({ searchParams }: PageProps<"/dashboard/new">) {
  const sp = await searchParams;
  const type = sp.type === "release" ? "release" : "artist";
  let parentId: string | null = null;
  let parentTitle: string | null = null;

  if (type === "release") {
    const { supabase, user } = await requireUser();
    const id = z.uuid().safeParse(sp.parent);
    if (!id.success) notFound();
    const { data: parent } = await supabase.from("pages").select("id, title").eq("id", id.data).eq("owner_id", user.id).is("parent_id", null).maybeSingle();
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
