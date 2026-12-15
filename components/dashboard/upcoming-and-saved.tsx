"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  Bookmark,
  CheckCircle2,
  ClipboardCheck,
} from "lucide-react";

import { searchCatalog } from "@/lib/data/demo/content";
import { listAssessments } from "@/lib/data/demo/assessment";
import { listEarnedCertificates } from "@/lib/data/learning-paths";
import { listBookmarkedCourseIds } from "@/lib/demo/course-notes";
import { subscribeDemoStorage } from "@/lib/demo/storage";
import { mockAttempts } from "@/lib/mocks/assessment";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function formatLocalDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Recently";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function ListSkeleton() {
  return (
    <div className="space-y-2.5" aria-busy="true" aria-label="Loading items">
      <Skeleton className="h-14 w-full rounded-lg" />
      <Skeleton className="h-14 w-full rounded-lg" />
    </div>
  );
}

export function UpcomingAssessmentsAndSavedSection({
  userId,
  enrolledIds,
}: {
  userId: string;
  enrolledIds: Set<string>;
}) {
  const [bookmarkIds, setBookmarkIds] = React.useState<string[]>(() => listBookmarkedCourseIds());
  const [certs, setCerts] = React.useState(() => listEarnedCertificates(userId));

  React.useEffect(() => {
    const sync = () => {
      setBookmarkIds(listBookmarkedCourseIds());
      setCerts(listEarnedCertificates(userId));
    };
    sync();
    return subscribeDemoStorage(sync);
  }, [userId]);

  const assessmentsQuery = useQuery({
    queryKey: ["assessments"],
    queryFn: () => listAssessments(),
  });

  const catalogQuery = useQuery({
    queryKey: ["dashboard-catalog"],
    queryFn: () => searchCatalog({ page: 1, pageSize: 30, sort: "popular" }),
  });

  const passedAssessmentIds = new Set(
    [...mockAttempts.values()]
      .filter((a) => a.user_id === userId && a.passed)
      .map((a) => a.assessment_id),
  );

  const upcomingAssessments = (assessmentsQuery.data ?? [])
    .filter((a) => !passedAssessmentIds.has(a.id))
    .slice(0, 3);

  const savedCourses = (catalogQuery.data?.hits ?? [])
    .filter((c) => bookmarkIds.includes(c.id))
    .slice(0, 3);

  const recommendedCourses = (catalogQuery.data?.hits ?? [])
    .filter((c) => !enrolledIds.has(c.id))
    .slice(0, 3);

  return (
    <div className="space-y-8">
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Upcoming Assessments */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="size-4" aria-hidden="true" />
              Assessments
            </CardTitle>
            <Link href="/assessments" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {assessmentsQuery.isLoading ? (
              <ListSkeleton />
            ) : assessmentsQuery.isError ? (
              <p className="text-xs text-destructive" role="alert">
                Unable to load assessments.{" "}
                <button type="button" onClick={() => void assessmentsQuery.refetch()} className="underline">
                  Retry
                </button>
              </p>
            ) : upcomingAssessments.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                You have passed all currently available assessments.
              </p>
            ) : (
              upcomingAssessments.map((asm) => (
                <Link
                  key={asm.id}
                  href={`/assessments/${asm.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-1 p-3 transition-colors hover:border-border-strong"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{asm.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {asm.estimated_minutes} min · {asm.passing_percent}% pass
                    </p>
                  </div>
                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Saved Courses */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Bookmark className="size-4" aria-hidden="true" />
              Saved courses
            </CardTitle>
            <Link href="/saved" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {catalogQuery.isLoading ? (
              <ListSkeleton />
            ) : catalogQuery.isError ? (
              <p className="text-xs text-destructive" role="alert">
                Unable to load saved courses.{" "}
                <button type="button" onClick={() => void catalogQuery.refetch()} className="underline">
                  Retry
                </button>
              </p>
            ) : savedCourses.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Bookmark courses in the catalog to keep them queued here.
              </p>
            ) : (
              savedCourses.map((course) => (
                <Link
                  key={course.id}
                  href={`/courses/${course.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-1 p-3 transition-colors hover:border-border-strong"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{course.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {course.category} · {course.estimated_hours}h
                    </p>
                  </div>
                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Earned Certificates */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="size-4" aria-hidden="true" />
              Earned certificates
            </CardTitle>
            <Link href="/profile" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              Profile
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {certs.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Complete a course and pass its final assessment to earn a verified certificate.
              </p>
            ) : (
              certs.slice(0, 3).map((cert) => (
                <Link
                  key={cert.credentialId}
                  href={cert.verificationUrl}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-1 p-3 transition-colors hover:border-border-strong"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{cert.courseTitle}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Issued {formatLocalDate(cert.completedAt)} · {cert.ceus} CEU
                    </p>
                  </div>
                  <CheckCircle2 className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recommended Next Learning */}
      {recommendedCourses.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-xl font-semibold">Recommended Learning</h3>
              <p className="text-xs text-muted-foreground">
                Next courses to expand your practical skill coverage.
              </p>
            </div>
            <Button variant="outline" size="sm" asChild className="text-xs">
              <Link href="/courses">
                Full catalog <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {recommendedCourses.map((course) => (
              <Link
                key={course.id}
                href={`/courses/${course.id}`}
                className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 transition-colors hover:border-border-strong"
              >
                <div>
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    {course.category}
                  </span>
                  <h4 className="mt-1.5 font-display text-sm font-semibold text-foreground">
                    {course.title}
                  </h4>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{course.subtitle}</p>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="capitalize">
                    {course.level} · {course.estimated_hours}h
                  </span>
                  <span className="font-semibold text-foreground">View Course</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
