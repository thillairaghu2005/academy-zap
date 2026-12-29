import type { Metadata } from "next";

import { MentorDetail } from "@/components/mentors/mentors";
import { PageContainer } from "@/components/shared/page-container";

export const metadata: Metadata = { title: "Mentor" };

export default async function MentorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PageContainer narrow>
      <MentorDetail id={id} />
    </PageContainer>
  );
}
