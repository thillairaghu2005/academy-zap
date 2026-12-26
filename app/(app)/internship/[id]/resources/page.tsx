import type { Metadata } from "next";

import { WorkspaceResources } from "@/components/internships/workspace";

export const metadata: Metadata = { title: "Internship resources" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkspaceResources programId={id} />;
}
