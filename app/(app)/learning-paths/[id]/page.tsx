import type { Metadata } from "next";

import { LearningPathDetail } from "@/components/learning/learning-path-detail";

export const metadata: Metadata = {
  title: "Learning Path",
  description: "Courses, hours and skills for one path.",
};

export default async function LearningPathPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  return <LearningPathDetail id={resolvedParams.id} />;
}
