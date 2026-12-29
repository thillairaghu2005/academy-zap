import type { Metadata } from "next";

import { MentorDirectory } from "@/components/mentors/mentors";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { PageContainer } from "@/components/shared/page-container";

export const metadata: Metadata = {
  title: "Mentors",
  description: "Find experienced practitioners who can help you keep climbing.",
  alternates: { canonical: "/mentors" },
  robots: { index: true, follow: true },
};

export default function MentorsPage() {
  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Climb" }, { label: "Mentors" }]} />
      <div className="mb-10">
        <h1 className="font-display text-h1">Talk to a mentor</h1>
        <p className="mt-2 text-muted-foreground">Get unblocked by people doing the work.</p>
      </div>
      <MentorDirectory />
    </PageContainer>
  );
}
