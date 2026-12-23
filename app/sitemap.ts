import type { MetadataRoute } from "next";

import { MOCK_PROBLEMS } from "@/lib/fixtures/seed/judge";
import { MOCK_LABS } from "@/lib/fixtures/seed/labs";
import { MOCK_COURSES } from "@/lib/fixtures/seed/courses";
import { listLearningPaths } from "@/lib/data/learning-paths";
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
    { url: `${SITE_URL}/legal/privacy`, lastModified, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/legal/terms`, lastModified, changeFrequency: "yearly", priority: 0.2 },
  ];

  const courseRoutes = MOCK_COURSES.reduce<MetadataRoute.Sitemap>((routes, course) => {
    if (course.status === "published") routes.push({ url: `${SITE_URL}/courses/${course.id}`, lastModified: course.updated_at, changeFrequency: "weekly", priority: 0.8 });
    return routes;
  }, []);
  const judgeRoutes = MOCK_PROBLEMS.map((problem) => ({
    url: `${SITE_URL}/judge/${problem.id}`,
    lastModified,
    changeFrequency: "monthly" as const,
    priority: 0.5,
  }));
  const labRoutes = MOCK_LABS.map((lab) => ({
    url: `${SITE_URL}/labs/${lab.id}`,
    lastModified,
    changeFrequency: "monthly" as const,
    priority: 0.5,
  }));

  const pathRoutes = listLearningPaths(false).map((p) => ({
    url: `${SITE_URL}/learning-paths/${p.id}`,
    lastModified,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  return [...staticRoutes, ...pathRoutes, ...courseRoutes, ...judgeRoutes, ...labRoutes];
}
