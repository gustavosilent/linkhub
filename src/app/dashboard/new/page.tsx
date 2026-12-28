import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { DiscoveryFlow } from "@/components/DiscoveryFlow";
import { NewPageForm } from "@/components/NewPageForm";
import { requireUser } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { siteUrl } from "@/lib/env";

export const metadata = { title: "NEW — LINKHUB" };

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
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Link href={parent ? `/dashboard/pages/${parent.id}` : "/dashboard"} className="kicker self-start hover:text-[#F4F2EE]">
          ← {parent ? parent.title : "HUB"}
        </Link>
        <h1 className="poster text-4xl sm:text-5xl">
          {parent ? `NEW IN ${parent.title}` : "NEW LINKHUB"}
          <span className="text-[#FF2A1F]">.</span>
        </h1>
      </div>

      <div className="inline-flex self-start border border-[var(--line-strong)]">
        <Link
          href={`/dashboard/new${parent ? `?parent=${parent.id}` : ""}`}
          className={`px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] transition ${
            !music ? "bg-[#F4F2EE] text-[#080808]" : "text-[var(--ink-muted)] hover:text-[#F4F2EE]"
          }`}
        >
          GENERAL HUB
        </Link>
        <Link
          href={`/dashboard/new?${query}import=music`}
          className={`border-l border-[var(--line-strong)] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] transition ${
            music ? "bg-[#F4F2EE] text-[#080808]" : "text-[var(--ink-muted)] hover:text-[#F4F2EE]"
          }`}
        >
          IMPORT MUSIC
        </Link>
      </div>

      {music ? (
        <DiscoveryFlow
          type={parent ? "release" : "artist"}
          parentId={parent?.id ?? null}
          parentTitle={parent?.title ?? null}
        />
      ) : (
        <div className="max-w-xl">
          <NewPageForm parentId={parent?.id ?? null} prefix={prefix} />
        </div>
      )}
    </div>
  );
}
