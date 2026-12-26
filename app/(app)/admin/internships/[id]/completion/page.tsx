import type { Metadata } from "next";

import { CompletionClient } from "@/components/internships/admin-programs";

export const metadata: Metadata = { title: "Admin · Completion rules" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CompletionClient programId={id} />;
}
