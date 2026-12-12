import { redirect } from "next/navigation";

export default async function ChallengePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/judge/${encodeURIComponent(id)}`);
}
