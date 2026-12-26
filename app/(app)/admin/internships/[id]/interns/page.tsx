import type { Metadata } from "next";

import { InternsClient } from "@/components/internships/admin-interns";

export const metadata: Metadata = { title: "Admin · Interns" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InternsClient programId={id} />;
}
