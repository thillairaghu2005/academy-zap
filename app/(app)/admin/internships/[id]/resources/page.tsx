import type { Metadata } from "next";

import { ResourcesClient } from "@/components/internships/admin-resources";

export const metadata: Metadata = { title: "Admin · Resources" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ResourcesClient programId={id} />;
}
