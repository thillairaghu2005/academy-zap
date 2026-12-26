import type { Metadata } from "next";

import { TasksClient } from "@/components/internships/admin-tasks";

export const metadata: Metadata = { title: "Admin · Tasks" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TasksClient programId={id} />;
}
