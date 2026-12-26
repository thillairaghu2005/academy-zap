import type { Metadata } from "next";

import { ProblemListClient } from "@/components/judge/problem-list-client";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Code Judge",
  description:
    "Solve engineering and algorithmic challenges inside the browser Monaco editor with deterministic test-case verdicts and submission history.",
  path: "/judge",
  keywords: ["code judge", "coding challenges", "deterministic grading", "algorithms"],
  index: true,
});

export default function JudgePage() {
  return <ProblemListClient />;
}
