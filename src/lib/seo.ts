/** Builds a clean, universal meta description (<=160 chars) for any LinkHub page. */
export function hubDescription(page: {
  title: string;
  bio: string | null;
  links: { section: string | null }[];
  rootTitle?: string;
  isRelease?: boolean;
}): string {
  const bio = page.bio?.replace(/\s+/g, " ").trim();
  if (bio) {
    return bio.length <= 160 ? bio : `${bio.slice(0, 157).trimEnd()}…`;
  }

  if (page.isRelease && page.rootTitle) {
    return `${page.title} · ${page.rootTitle} — links and details on LinkHub.`;
  }

  const categories = [...new Set(page.links.map((l) => l.section?.trim()).filter((s): s is string => Boolean(s)))].slice(0, 4);
  if (categories.length > 0) {
    return `${page.title} — ${categories.join(", ")}. One link to everything on LinkHub.`;
  }

  return `${page.title} — all links, projects, and profiles in one place on LinkHub.`;
}
