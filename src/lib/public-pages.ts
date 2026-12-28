import { cacheLife, cacheTag } from "next/cache";
import { asAnon } from "@/lib/db";

export interface PublicLink { id: string; label: string; url: string; platform: string; featured: boolean; section: string | null }
export interface PublicPhoto { id: string; url: string; caption: string | null }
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
  photos: PublicPhoto[];
  /** True when the page is linked to a music database entry. */
  isMusic: boolean;
}

export const pageTag = (rootSlug: string) => `page:${rootSlug}`;

interface PageRow { id: string; slug: string; title: string; bio: string | null; artwork_url: string | null; background_url: string | null; profile_url: string | null; mbid: string | null }

/**
 * Published page (and its visible links) as the anonymous role; RLS guarantees drafts and hidden
 * links never come back. Tagged by root slug so owner edits can expire it immediately.
 * Errors are thrown (never cached); "not found" is cached as null until the tag is expired.
 */
export async function getPublicPage(rootSlug: string, releaseSlug: string | null): Promise<PublicPage | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(pageTag(rootSlug));

  return asAnon(async (db) => {
    const cols = "id, slug, title, bio, artwork_url, background_url, profile_url, mbid";
    const { rows: [root] } = await db.query<PageRow>(`select ${cols} from pages where slug = $1 and parent_id is null`, [rootSlug]);
    if (!root) return null;

    let page = root;
    if (releaseSlug) {
      const { rows: [child] } = await db.query<PageRow>(`select ${cols} from pages where parent_id = $1 and slug = $2`, [root.id, releaseSlug]);
      if (!child) return null;
      page = child;
    }

    const { rows: links } = await db.query<PublicLink>(
      "select id, label, url, platform, featured, section from links where page_id = $1 order by position, created_at", [page.id]);

    const { rows: photos } = await db.query<PublicPhoto>(
      "select id, url, caption from photos where page_id = $1 order by position, created_at", [page.id]);

    let releases: PublicRelease[] = [];
    if (!releaseSlug) {
      const { rows } = await db.query<PageRow>("select slug, title, artwork_url from pages where parent_id = $1 order by created_at desc", [root.id]);
      releases = rows.map((r) => ({ slug: r.slug, title: r.title, artworkUrl: r.artwork_url }));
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
      links,
      releases,
      photos,
      isMusic: Boolean(page.mbid),
    };
  });
}
