import type { Metadata } from "next";

import { WorkspaceCheckins } from "@/components/internships/workspace";

export const metadata: Metadata = { title: "Check-ins" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkspaceCheckins programId={id} />;
}
