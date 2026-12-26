import type { Metadata } from "next";

import { LandingPage } from "@/components/landing/landing-page";
import { searchCatalog } from "@/lib/data/demo/content";
import type { CourseSummary } from "@/lib/contracts/content";

export const metadata: Metadata = {
  title: "Learn. Build. Prove.",
  description:
    "Learn the technology. Build the capability. Prove the skill through structured learning paths, isolated virtual labs, a deterministic code judge, and verifiable credentials.",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
};

export default async function MarketingHomePage() {
  let courses: CourseSummary[] = [];
  let catalogUnavailable = false;

  try {
    const catalog = await searchCatalog({ page: 1, pageSize: 50 });
    courses = catalog.hits;
  } catch (error) {
    catalogUnavailable = true;
    console.error("[public-catalog] request failed", {
      error: error instanceof Error ? error.name : "UnknownError",
    });
  }

  return <LandingPage courses={courses} catalogUnavailable={catalogUnavailable} />;
}
