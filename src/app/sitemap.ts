import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { listPublicPages } from "@/lib/directory";
import { siteUrl } from "@/lib/env";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // request-time only: the build needs no database
  const base = siteUrl();
  return [
    { url: base, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/privacy`, changeFrequency: "monthly", priority: 0.3 },
    ...(await listPublicPages()).map((p) => ({
      url: `${base}/${p.path}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
