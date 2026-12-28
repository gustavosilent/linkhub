/** Titles are written by users: keep each on one line and unable to form Markdown links or headings. */
export const plainTitle = (s: string) => s.replace(/[\r\n\t]+/g, " ").replace(/[[\]()<>#*_`|]/g, "").trim().slice(0, 120);

export function llmsText(base: string, pages: { path: string; title: string }[]): string {
  return [
    "# LinkHub",
    "",
    "> Link pages for people, groups and projects. Each page gathers public links, such as websites, social profiles, groups, shops, videos and music, plus optional photos.",
    "",
    "Page content is published by its owners and is not verified by LinkHub.",
    "",
    "## Site",
    "",
    `- [Home](${base}/): create a page`,
    `- [Privacy and rules](${base}/privacy)`,
    `- [Sitemap](${base}/sitemap.xml)`,
    "",
    "## Published pages",
    "",
    ...pages.map((p) => `- [${plainTitle(p.title) || p.path}](${base}/${p.path})`),
    "",
  ].join("\n");
}
