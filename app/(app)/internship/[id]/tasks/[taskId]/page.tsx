import type { Metadata } from "next";

import { TaskDetailView } from "@/components/internships/workspace";

export const metadata: Metadata = { title: "Task" };

export default async function Page({ params }: { params: Promise<{ id: string; taskId: string }> }) {
  const { id, taskId } = await params;
  return <TaskDetailView programId={id} taskId={taskId} />;
}
