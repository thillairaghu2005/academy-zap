"use client";

import { useQuery } from "@tanstack/react-query";
import { SearchX, Users } from "lucide-react";

import { InstructorCard } from "@/components/courses/instructor-card";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { JsonLd } from "@/components/seo/json-ld";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { SkeletonLines } from "@/components/shared/skeletons";
import { apiErrorMessage } from "@/lib/api/client";
import { getMentor, listMentors } from "@/lib/fixtures/services/practice";

export function MentorDirectory() {
  const query = useQuery({ queryKey: ["mentors"], queryFn: listMentors });
  if (query.isError) {
    return <ErrorState message={apiErrorMessage(query.error)} onRetry={() => query.refetch()} />;
  }
  if (!query.data) return <SkeletonLines count={5} className="max-w-xl" />;
  if (query.data.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No mentors available yet"
        description="The mentor directory is being prepared. Check back soon or keep learning in the meantime."
      />
    );
  }
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {query.data.map((mentor) => (
        <InstructorCard key={mentor.id} mentor={mentor} />
      ))}
    </div>
  );
}

export function MentorDetail({ id }: { id: string }) {
  const query = useQuery({ queryKey: ["mentor", id], queryFn: () => getMentor(id), retry: false });
  if (query.isError) {
    return (
      <EmptyState
        icon={SearchX}
        title="Mentor not found"
        description="It may have been removed, or the address is wrong."
      />
    );
  }
  const mentor = query.data;
  if (!mentor) return <SkeletonLines count={5} className="max-w-xl" />;
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: mentor.name,
          jobTitle: mentor.role,
          knowsAbout: mentor.skills,
        }}
      />
      <Breadcrumbs items={[{ label: "Mentors", href: "/mentors" }, { label: mentor.name }]} />
      <div className="mb-8">
        <h1 className="font-display text-h1">Learn from the people doing the work.</h1>
      </div>
      <InstructorCard mentor={mentor} />
    </>
  );
}
