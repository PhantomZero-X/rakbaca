import type { MetadataRoute } from "next";
import { CATALOG } from "@/lib/catalog";
import { CURATED } from "@/lib/discovery";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: SITE_URL, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/catalog`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/discover`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    ...CATALOG.map((w) => ({
      url: `${SITE_URL}/catalog/${w.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...CATALOG.map((w) => ({
      url: `${SITE_URL}/catalog/${w.slug}/read/1`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...CURATED.map((i) => ({
      url: `${SITE_URL}/discover/${i.source}/${i.id}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
