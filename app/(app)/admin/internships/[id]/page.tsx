import type { Metadata } from "next";

import { EditProgramClient } from "@/components/internships/admin-programs";

export const metadata: Metadata = { title: "Admin · Program" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EditProgramClient programId={id} />;
}
