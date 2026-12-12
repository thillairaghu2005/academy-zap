"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  ExternalLink,
  Layers,
  Pencil,
  Plus,
  Search,
  ShieldX,
  Star,
  Users,
} from "lucide-react";

import { listCoursesAdmin } from "@/lib/data/demo/admin";
import { listLearningPaths } from "@/lib/data/learning-paths";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonGrid } from "@/components/shared/skeletons";

export function InstructorDashboard() {
  const { user, isLoading, isInstructor, isAdmin } = useSession();
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "published" | "draft">("all");

  const coursesQuery = useQuery({
    queryKey: ["instructor-courses"],
    queryFn: () => listCoursesAdmin(),
    enabled: Boolean(user && isInstructor),
  });

  if (isLoading) {
    return (
      <PageContainer>
        <SkeletonGrid count={4} />
      </PageContainer>
    );
  }

  if (!user || !isInstructor) {
    return (
      <PageContainer narrow>
        <EmptyState
          icon={ShieldX}
          title="Instructor access required"
          description="Sign in with an instructor or administrator account to manage authored courses and curriculum analytics."
          primaryAction={
            <Button asChild>
              <Link href="/login?next=/instructor">Sign in</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const allCourses = coursesQuery.data ?? [];
  const authoredCourses = isAdmin
    ? allCourses
    : allCourses.filter(
        (c) =>
          c.instructor.id === user.id ||
          c.instructor.display_name === user.display_name,
      );
  const displayCourses = authoredCourses.length > 0 ? authoredCourses : allCourses.slice(0, 6);
  const showingCatalogOverview = !isAdmin && authoredCourses.length === 0 && allCourses.length > 0;
  const filteredCourses = displayCourses.filter((course) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      course.title.toLowerCase().includes(q) ||
      course.category.toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "published"
        ? course.status === "published"
        : course.status !== "published");
    return matchesSearch && matchesStatus;
  });
  const totalEnrolled = displayCourses.reduce((sum, c) => sum + c.enrolled_count, 0);
  const rated = displayCourses.filter((c) => c.rating > 0);
  const avgRating =
    rated.length > 0
      ? (rated.reduce((sum, c) => sum + c.rating, 0) / rated.length).toFixed(1)
      : "—";
  const draftOrReview = displayCourses.filter((c) => c.status !== "published").length;
  const activePathsCount = listLearningPaths(false).length;

  return (
    <PageContainer className="space-y-8 py-6 sm:py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Faculty Workspace
          </p>
          <h1 className="mt-1 font-display text-h1">Instructor Portal</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your curriculum, track real learner enrollments, and submit revisions for review.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin/courses/new">
                <Plus className="size-4" />
                Author new course
              </Link>
            </Button>
          )}
          <Button variant="outline" size="sm" asChild>
            <Link href="/courses">View live catalog</Link>
          </Button>
        </div>
      </div>

      {/* Real Catalog Overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="flex flex-col gap-2 p-5">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Courses</span>
            <BookOpen className="size-4" />
          </div>
          <p className="font-display text-2xl font-semibold tabular-nums">
            {displayCourses.length}
          </p>
          <span className="text-xs text-muted-foreground">
            {draftOrReview} in draft or review
          </span>
        </Card>

        <Card className="flex flex-col gap-2 p-5">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Learners</span>
            <Users className="size-4" />
          </div>
          <p className="font-display text-2xl font-semibold tabular-nums">
            {totalEnrolled.toLocaleString()}
          </p>
          <span className="text-xs text-muted-foreground">Across active courses</span>
        </Card>

        <Card className="flex flex-col gap-2 p-5">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Average Rating</span>
            <Star className="size-4" />
          </div>
          <p className="font-display text-2xl font-semibold tabular-nums">{avgRating}</p>
          <span className="text-xs text-muted-foreground">
            From {rated.reduce((s, c) => s + c.review_count, 0).toLocaleString()} reviews
          </span>
        </Card>

        <Card className="flex flex-col gap-2 p-5">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Learning Paths</span>
            <Layers className="size-4" />
          </div>
          <p className="font-display text-2xl font-semibold tabular-nums">
            {activePathsCount}
          </p>
          <Link href="/learning-paths" className="text-xs font-medium text-foreground hover:underline">
            Explore active pathways
          </Link>
        </Card>
      </div>

      {/* Course Portfolio */}
      <div>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">Curriculum Portfolio</h2>
            {showingCatalogOverview ? (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Showing published catalog overview. Course authoring and publishing require administrator permissions.
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter portfolio…"
                aria-label="Filter instructor course portfolio"
                className="h-8 pl-8 text-xs"
              />
            </div>
            {(["all", "published", "draft"] as const).map((tab) => (
              <Button
                key={tab}
                type="button"
                size="sm"
                variant={statusFilter === tab ? "default" : "outline"}
                aria-pressed={statusFilter === tab}
                onClick={() => setStatusFilter(tab)}
                className="h-8 text-xs capitalize"
              >
                {tab === "draft" ? "Draft / Review" : tab}
              </Button>
            ))}
          </div>
        </div>
        {coursesQuery.isLoading ? (
          <SkeletonGrid count={3} />
        ) : coursesQuery.isError ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-5 text-sm" role="alert">
            <p className="font-medium text-destructive">Unable to load curriculum portfolio.</p>
            <p className="mt-1 text-muted-foreground">
              {coursesQuery.error instanceof Error ? coursesQuery.error.message : "Please try again."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => void coursesQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : filteredCourses.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No matching courses"
            description="Adjust your search or status filter to view courses in your portfolio."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredCourses.map((course) => (
              <Card key={course.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {course.category}
                    </span>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {course.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <h3 className="mt-2 font-display text-base font-semibold leading-snug">
                    {course.title}
                  </h3>
                  <div className="mt-4 flex flex-col gap-2 text-xs text-muted-foreground">
                    <div className="flex items-center justify-between">
                      <span>Enrolled learners</span>
                      <span className="font-medium text-foreground">
                        {course.enrolled_count.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Rating</span>
                      <span className="font-medium text-foreground">
                        {course.rating > 0 ? `${course.rating.toFixed(1)} (${course.review_count})` : "Unrated"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Modules / Duration</span>
                      <span className="font-medium text-foreground">
                        {course.syllabus.length} modules · {course.estimated_hours}h
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1 text-xs" asChild>
                    <Link href={`/courses/${course.id}`}>
                      <ExternalLink className="size-3.5" />
                      Preview
                    </Link>
                  </Button>
                  {isAdmin && (
                    <Button size="sm" className="flex-1 text-xs" asChild>
                      <Link href={`/admin/courses/${course.id}/edit`}>
                        <Pencil className="size-3.5" />
                        Edit
                      </Link>
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
