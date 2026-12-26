import type { Metadata } from "next";

import { TaskBoard } from "@/components/internships/workspace";

export const metadata: Metadata = { title: "Internship tasks" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TaskBoard programId={id} />;
}
