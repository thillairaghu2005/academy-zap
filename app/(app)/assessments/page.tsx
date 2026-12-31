import type { Metadata } from "next";

import { AssessmentCatalogClient } from "@/components/assessments/catalog-client";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Assessments",
  description:
    "Validate technical readiness with timed multiple-choice, short-answer, and coding checkpoints graded deterministically with domain weighting.",
  path: "/assessments",
  keywords: ["technical assessments", "skill verification", "certification practice"],
  index: true,
});

export default function AssessmentsPage() {
  return <AssessmentCatalogClient />;
}
