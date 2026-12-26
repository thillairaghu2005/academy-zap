"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Plus } from "lucide-react";

import { CourseStatusBadge } from "@/components/admin/status-badges";
import { useSession } from "@/components/providers/session-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonLines } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiErrorMessage } from "@/lib/api/client";
import { listStudioCourses } from "@/lib/fixtures/services/studio";
import { formatMoney } from "@/lib/format";
import { formatDate } from "@/lib/format-admin";

export type StudioBase = "/instructor/courses" | "/admin/courses";

export const courseHref = (base: StudioBase, id: string) =>
  base === "/admin/courses" ? `${base}/${id}/edit` : `${base}/${id}`;

export function CourseList({ base }: { base: StudioBase }) {
  const { user, isAdmin } = useSession();
  const [search, setSearch] = React.useState("");
  const query = useQuery({
    queryKey: ["studio-courses"],
    queryFn: listStudioCourses,
    enabled: Boolean(user),
  });

  const mine = (query.data ?? []).filter((c) => isAdmin || c.instructor.id === user?.id);
  const needle = search.trim().toLowerCase();
  const shown = mine.filter((c) => `${c.title} ${c.category}`.toLowerCase().includes(needle));
  const newButton = (
    <Button asChild>
      <Link href={`${base}/new`}>
        <Plus className="size-4" />
        New course
      </Link>
    </Button>
  );

  return (
    <PageContainer narrow>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-h1">{isAdmin ? "Courses" : "Your courses"}</h1>
        {newButton}
      </div>

      <div className="mt-6">
        {query.isError && !query.data ? (
          <ErrorState
            title="Couldn't load courses"
            message={apiErrorMessage(query.error)}
            onRetry={() => query.refetch()}
          />
        ) : !query.data ? (
          <SkeletonLines count={6} />
        ) : mine.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No courses yet"
            description="Create a course to start writing."
            primaryAction={newButton}
          />
        ) : (
          <>
            <Input
              type="search"
              aria-label="Search courses"
              placeholder="Search courses"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <p className="sr-only" role="status">
              {shown.length} courses
            </p>
            {shown.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">No course matches.</p>
            ) : (
              <ul className="mt-4 divide-y divide-border rounded-xl border border-border bg-card">
                {shown.map((course) => {
                  const lessons = course.syllabus.reduce((n, s) => n + s.lessons.length, 0);
                  return (
                    <li key={course.id}>
                      <Link
                        href={courseHref(base, course.id)}
                        className="flex items-start justify-between gap-3 p-4 outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                      >
                        <span className="min-w-0">
                          <span className="block font-medium [overflow-wrap:anywhere]">{course.title}</span>
                          <span className="mt-1 block text-small text-muted-foreground">
                            {course.category} · {lessons} {lessons === 1 ? "lesson" : "lessons"} ·{" "}
                            {course.price_cents ? formatMoney(course.price_cents) : "Free"} · Updated{" "}
                            {formatDate(course.updated_at)}
                          </span>
                        </span>
                        <span className="shrink-0">
                          <CourseStatusBadge status={course.status} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </PageContainer>
  );
}
