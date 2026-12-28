import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicPageView } from "@/components/PublicPageView";
import { getPublicPage } from "@/lib/public-pages";

// Request-time render (slugs are user-defined). The database read is cached in getPublicPage, so this is cheap.
// Note: with Cache Components the response starts with HTTP 200, so unknown slugs render the not-found UI
// with a <meta name="robots" content="noindex"> instead of a 404 status (documented Next.js behaviour).
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPublicPage(slug.toLowerCase(), null);
  if (!page) return { title: "Not found", robots: { index: false } };
  return {
    title: `${page.title} — LinkHub`,
    description: page.bio ?? `${page.title} — links, projects and profiles on LinkHub.`,
    openGraph: { title: page.title, description: page.bio ?? undefined, images: page.profileUrl || page.artworkUrl ? [page.profileUrl ?? page.artworkUrl!] : undefined },
  };
}

export default async function ArtistPage({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  const page = await getPublicPage(slug.toLowerCase(), null);
  if (!page) notFound();
  return <PublicPageView page={page} />;
}
