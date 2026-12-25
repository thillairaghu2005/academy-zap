import type { Metadata } from "next";

import { ProblemListClient } from "@/components/judge/problem-list-client";

export const metadata: Metadata = {
  title: "Practice problems",
  description: "Solve coding problems in your browser.",
  alternates: { canonical: "/judge" },
  robots: { index: true, follow: true },
};

export default function JudgePage() {
  return <ProblemListClient />;
}
