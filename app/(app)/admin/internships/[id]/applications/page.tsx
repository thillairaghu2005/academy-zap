import type { Metadata } from "next";

import { ApplicationsClient } from "@/components/internships/admin-applications";

export const metadata: Metadata = { title: "Admin · Applications" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ApplicationsClient programId={id} />;
}
