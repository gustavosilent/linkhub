import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

export interface PublicLink { id: string; label: string; platform: string; featured: boolean }
export interface PublicRelease { slug: string; title: string; artworkUrl: string | null }
export interface PublicPage {
  id: string;
  slug: string;
  rootSlug: string;
  rootTitle: string;
  title: string;
  bio: string | null;
  artworkUrl: string | null;
  backgroundUrl: string | null;
  profileUrl: string | null;
  isRelease: boolean;
  links: PublicLink[];
  releases: PublicRelease[];
}

export const pageTag = (rootSlug: string) => `page:${rootSlug}`;

/**
 * Published page (and its visible links) via the anonymous client; RLS guarantees drafts and hidden
 * links never come back. Tagged by root slug so owner edits can expire it immediately.
 * Errors are thrown (never cached); "not found" is cached as null until the tag is expired.
 */
export async function getPublicPage(rootSlug: string, releaseSlug: string | null): Promise<PublicPage | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(pageTag(rootSlug));

  const sb = createPublicClient();
  const cols = "id, slug, title, bio, artwork_url, background_url, profile_url";
  const { data: root, error: e1 } = await sb.from("pages").select(cols).eq("slug", rootSlug).is("parent_id", null).maybeSingle();
  if (e1) throw new Error("public page query failed");
  if (!root) return null;

  let page = root;
  if (releaseSlug) {
    const { data: child, error } = await sb.from("pages").select(cols).eq("parent_id", root.id).eq("slug", releaseSlug).maybeSingle();
    if (error) throw new Error("public release query failed");
    if (!child) return null;
    page = child;
  }

  const { data: links, error: e2 } = await sb.from("links").select("id, label, platform, featured").eq("page_id", page.id).order("position").order("created_at");
  if (e2) throw new Error("public links query failed");

  let releases: PublicRelease[] = [];
  if (!releaseSlug) {
    const { data, error } = await sb.from("pages").select("slug, title, artwork_url").eq("parent_id", root.id).order("created_at", { ascending: false });
    if (error) throw new Error("public releases query failed");
    releases = (data ?? []).map((r) => ({ slug: r.slug, title: r.title, artworkUrl: r.artwork_url }));
  }

  return {
    id: page.id,
    slug: page.slug,
    rootSlug: root.slug,
    rootTitle: root.title,
    title: page.title,
    bio: page.bio,
    artworkUrl: page.artwork_url,
    backgroundUrl: page.background_url,
    profileUrl: page.profile_url,
    isRelease: Boolean(releaseSlug),
    links: (links ?? []).map((l) => ({ id: l.id, label: l.label, platform: l.platform, featured: Boolean(l.featured) })),
    releases,
  };
}
