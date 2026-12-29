import type { Metadata } from "next";
import { Users } from "lucide-react";

import { InstructorCard } from "@/components/courses/instructor-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { listInstructors } from "@/lib/fixtures/services/instructors";
import { NotAvailable } from "@/components/shared/not-available";
import { REAL_BACKEND } from "@/lib/features";

export const metadata: Metadata = {
  title: "Mentors",
  description: "Find experienced practitioners who can help you keep climbing.",
  alternates: { canonical: "/mentors" },
  robots: { index: true, follow: true },
};

export default async function MentorsPage() {
  if (REAL_BACKEND) return <NotAvailable />;
  const mentors = await listInstructors();

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Climb" }, { label: "Mentors" }]} />
      <div className="mb-10">
        <h1 className="font-display text-h1">Talk to a mentor</h1>
        <p className="mt-2 text-muted-foreground">Get unblocked by people doing the work.</p>
      </div>

      {mentors.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No mentors available yet"
          description="The mentor directory is being prepared. Check back soon or keep learning in the meantime."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {mentors.map((mentor) => (
            <InstructorCard key={mentor.id} instructorId={mentor.id} initialInstructor={mentor} />
          ))}
        </div>
      )}
    </PageContainer>
  );
}
