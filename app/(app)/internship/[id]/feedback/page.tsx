import type { Metadata } from "next";

import { WorkspaceFeedback } from "@/components/internships/workspace";

export const metadata: Metadata = { title: "Feedback" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkspaceFeedback programId={id} />;
}
