import type { Metadata } from "next";

import { LearningPaths } from "@/components/learning/learning-paths";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Learning Paths",
  description:
    "Follow role-based engineering roadmaps connecting structured courses, hands-on virtual labs, code challenges, assessments, and verifiable credentials.",
  path: "/learning-paths",
  keywords: ["learning paths", "career roadmaps", "cybersecurity path", "cloud engineering path"],
  index: true,
});

export default function LearningPathsPage() {
  return <LearningPaths />;
}
