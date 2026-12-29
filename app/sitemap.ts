import type { MetadataRoute } from "next";

import { getSiteUrl } from "@/lib/seo";

const SITE_URL = getSiteUrl().origin;

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/courses`, lastModified, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/learning-paths`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/assessments`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/judge`, lastModified, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/labs`, lastModified, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/pricing`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/faq`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/about`, lastModified, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_URL}/contact`, lastModified, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_URL}/legal/refunds`, lastModified, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/legal/privacy`, lastModified, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/legal/terms`, lastModified, changeFrequency: "yearly", priority: 0.2 },
  ];

  return staticRoutes;
}
