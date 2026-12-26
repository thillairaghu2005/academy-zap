import type { Metadata } from "next";

import { WorkspaceHome } from "@/components/internships/workspace";

export const metadata: Metadata = { title: "Internship workspace" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkspaceHome programId={id} />;
}
