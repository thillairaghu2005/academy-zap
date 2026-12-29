import type { Metadata } from "next";

import { ReviewQueueClient } from "@/components/assessments/review-queue-client";

export const metadata: Metadata = { title: "Grading queue" };

export default function AssessmentReviewsPage() {
  return <ReviewQueueClient />;
}
