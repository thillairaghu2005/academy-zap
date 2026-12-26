import type { Metadata } from "next";

import { WorkspaceCertificate } from "@/components/internships/workspace";

export const metadata: Metadata = { title: "Completion certificate" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkspaceCertificate programId={id} />;
}
