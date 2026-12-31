import type { Metadata } from "next";

import { LearningPaths } from "@/components/learning/learning-paths";

export const metadata: Metadata = {
  title: "Learning Paths",
  description: "Courses in order, from first lesson to job-ready skills.",
  alternates: { canonical: "/learning-paths" },
};

export default function LearningPathsPage() {
  return <LearningPaths />;
}
