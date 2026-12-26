import type { Metadata } from "next";

import { InternshipDetailClient } from "@/components/internships/public";

export const metadata: Metadata = { title: "Internship" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InternshipDetailClient programId={id} />;
}
