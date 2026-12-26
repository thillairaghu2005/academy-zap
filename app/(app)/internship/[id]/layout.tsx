import { WorkspaceShell } from "@/components/internships/workspace";

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <WorkspaceShell programId={id}>{children}</WorkspaceShell>;
}
