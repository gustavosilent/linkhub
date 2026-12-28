import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicPageView } from "@/components/PublicPageView";
import { getPublicPage } from "@/lib/public-pages";
import { hubDescription } from "@/lib/seo";

// Request-time render (slugs are user-defined). The database read is cached in getPublicPage, so this is cheap.
// Note: with Cache Components the response starts with HTTP 200, so unknown slugs render the not-found UI
// with a <meta name="robots" content="noindex"> instead of a 404 status (documented Next.js behaviour).
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPublicPage(slug.toLowerCase(), null);
  if (!page) return { title: "Not found", robots: { index: false } };
  const description = hubDescription(page);
  const image = page.backgroundUrl || page.profileUrl || page.artworkUrl || undefined;
  const canonical = `/${page.rootSlug}`;
  const fullTitle = `${page.title} — LinkHub`;

  return {
    title: page.title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "profile",
      siteName: "LinkHub",
      title: fullTitle,
      description,
      url: canonical,
      ...(image ? { images: [image] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default async function HubPage({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  const page = await getPublicPage(slug.toLowerCase(), null);
  if (!page) notFound();
  return <PublicPageView page={page} />;
}
