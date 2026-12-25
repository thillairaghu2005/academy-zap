import type { Metadata } from "next";

import { LearningPaths } from "@/components/learning/learning-paths";

export const metadata: Metadata = {
  title: "Learning Paths",
  description: "Courses, labs and assessments, in order.",
};

export default function LearningPathsPage() {
  return <LearningPaths />;
}
