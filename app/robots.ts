import type { MetadataRoute } from "next";

import { getSiteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/learning-paths", "/courses", "/judge", "/labs", "/assessments", "/pricing", "/faq", "/rank/verify/"],
      disallow: [
        "/admin/",
        "/cart",
        "/checkout/",
        "/dashboard",
        "/profile",
        "/support",
        "/assessments/*/attempt/",
        "/rank",
        "/guilds",
        "/mentors",
        "/courses/*/learn",
        "/labs/*/session/",
        "/offline",
      ],
    },
    sitemap: `${getSiteUrl().origin}/sitemap.xml`,
  };
}
