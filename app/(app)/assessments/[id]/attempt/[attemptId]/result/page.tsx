import type { Metadata } from "next";

import { AttemptResultClient } from "@/components/assessments/result-client";

export const metadata: Metadata = { title: "Assessment result" };

export default async function AttemptResultPage({
  params,
}: {
  params: Promise<{ id: string; attemptId: string }>;
}) {
  const { attemptId } = await params;
  return <AttemptResultClient attemptId={attemptId} />;
}
