import type { Metadata } from "next";

import { AssessmentDetailClient } from "@/components/assessments/assessment-detail-client";
import { buildMetadata } from "@/lib/seo";

interface AssessmentDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: AssessmentDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  return buildMetadata({
    title: "Assessment Details",
    description:
      "Review domain weightings, attempt policy, passing criteria, and instructions before starting your timed technical assessment.",
    path: `/assessments/${id}`,
    keywords: ["technical assessment", "exam blueprint"],
    index: true,
  });
}

export default async function AssessmentDetailPage({
  params,
}: AssessmentDetailPageProps) {
  const { id } = await params;
  return <AssessmentDetailClient assessmentId={id} />;
}
