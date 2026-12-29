"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, ChevronDown, ChevronUp, Download, LoaderCircle } from "lucide-react";

import { MARKETPLACE_COURSES } from "@/lib/fixtures/seed/marketplace";
import type { Course, CourseLesson } from "@/lib/contracts/content";
import {
  enroll,
  getCourseProgress,
  type CourseProgress,
} from "@/lib/fixtures/services/content";
import { hasEntitlement } from "@/lib/fixtures/services/commerce";
import { CourseReviews } from "@/components/courses/course-reviews";
import { AddToCartButton } from "@/components/commerce/add-to-cart-button";
import { BuyNowButton } from "@/components/commerce/buy-now-button";
import { useSession } from "@/components/providers/session-provider";
import { SaveButton } from "@/components/learner/save-button";
import { AUTH_MODE } from "@/lib/config";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { PageContainer } from "@/components/shared/page-container";
import { ErrorState } from "@/components/shared/error-state";
import { isUnpaid, LockedState } from "@/components/shared/locked-state";
import { formatMarketPrice } from "@/components/courses/marketplace/price-format";

function getLessonActivityLabel(lesson: CourseLesson): string {
  // Titles are only a hint for demo seed data; authored lessons are what their kind says.
  const title = AUTH_MODE === "demo" ? lesson.title.toLowerCase() : "";
  if (title.includes("lab") || title.includes("hands-on")) return "Lab";
  if (title.includes("assessment") || title.includes("capstone")) return "Assessment";
  if (title.includes("quiz") || title.includes("knowledge check")) return "Quiz";
  if (lesson.kind === "quiz") return "Quiz";
  return lesson.kind === "article" ? "Article" : "Video";
}

function LessonRow({
  lesson,
  completed,
  index,
  onPreview,
}: {
  lesson: CourseLesson;
  completed: boolean;
  index: number;
  onPreview?: () => void;
}) {
  const content = (
    <span className="flex min-h-11 w-full items-center gap-3 px-4 py-3">
      <span className="w-5 shrink-0 text-xs text-muted-foreground">
        {completed ? <Check className="size-4" aria-label="Completed" /> : index + 1}
      </span>
      <span className="min-w-0 flex-1 break-words text-sm text-foreground">{lesson.title}</span>
      <span className="shrink-0 text-right text-xs text-muted-foreground">
        {getLessonActivityLabel(lesson)}
        {lesson.duration_seconds > 0 && ` · ${Math.round(lesson.duration_seconds / 60)} min`}
      </span>
      {lesson.isPreview && <Badge variant="outline">Preview</Badge>}
    </span>
  );

  return onPreview ? (
    <button type="button" onClick={onPreview} className="w-full rounded-md text-left hover:bg-surface-2">
      {content}
    </button>
  ) : (
    <div>{content}</div>
  );
}

export function CourseDetailClient({
  course,
  previewMode = false,
}: {
  course: Course;
  previewMode?: boolean;
}) {
  const router = useRouter();
  const { user } = useSession();
  const queryClient = useQueryClient();
  const userId = user?.id ?? "";
  const isEnrolledUser = Boolean(user);
  const isFree = course.price_cents === 0;
  const isPublished = course.status === "published";
  const isPreview = previewMode || !isPublished;

  const [collapsedSections, setCollapsedSections] = React.useState<Record<string, boolean>>({});

  const toggleSection = React.useCallback((sectionId: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  }, []);

  const toggleAllSections = React.useCallback((collapse: boolean) => {
    const updated: Record<string, boolean> = {};
    for (const sec of course.syllabus) {
      updated[sec.id] = collapse;
    }
    setCollapsedSections(updated);
  }, [course.syllabus]);

  const allLessons = course.syllabus.flatMap((section) => section.lessons);
  const relatedCourses = React.useMemo(() => {
    // Seed courses: not real in backend mode.
    if (AUTH_MODE === "backend") return [];
    return MARKETPLACE_COURSES.filter(
      (c) => c.category === course.category && c.id !== course.id,
    ).slice(0, 3);
  }, [course.category, course.id]);

  const {
    data: progress,
    isLoading: progressLoading,
    error: progressError,
  } = useQuery({
    queryKey: ["course-progress", course.id, userId],
    queryFn: () => getCourseProgress(course.id, userId),
    enabled: isEnrolledUser && isPublished,
  });

  const enrollMutation = useMutation({
    mutationFn: () => enroll(course.id, userId),
    onSuccess: (enrollment) => {
      queryClient.setQueryData<CourseProgress>(
        ["course-progress", course.id, userId],
        { enrollment, completed_lesson_ids: [] },
      );
      toast.success("Enrolled.");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const ownedQuery = useQuery({
    queryKey: ["entitlement", course.id, userId],
    queryFn: () => AUTH_MODE === "demo" && hasEntitlement(userId, course.id),
    enabled: isEnrolledUser && !isFree && isPublished,
  });
  const owned = ownedQuery.data ?? false;

  const enrollment = progress?.enrollment ?? null;
  const progressPct = Math.round(enrollment?.progress_pct ?? 0);
  const instructorLine = [course.instructor.display_name, course.instructor.title].filter(Boolean).join(", ");
  const completedSet = new Set(progress?.completed_lesson_ids ?? []);
  const completedCount = allLessons.filter((l) => completedSet.has(l.id)).length;
  const isDraft = course.status === "draft";

  const allCollapsed = course.syllabus.every((section) => collapsedSections[section.id]);

  const downloadSyllabus = () => {
    const text = [
      `COURSE:         ${course.title}`,
      `LEVEL:          ${course.level}`,
      `ESTIMATED TIME: ${course.estimated_hours} hours`,
      `INSTRUCTOR:     ${instructorLine}`,
      ``,
      `OVERVIEW:`,
      course.description,
      ``,
      `SYLLABUS:`,
      ...course.syllabus.flatMap((sec, si) => [
        `\n[Module ${si + 1}: ${sec.title}]`,
        ...sec.lessons.map((l, li) => `  ${si + 1}.${li + 1} - ${l.title} (${l.kind})`),
      ]),
    ].join("\n");

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${course.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-syllabus.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success("Course syllabus downloaded.");
  };

  return (
    <PageContainer className="max-w-6xl pt-0 pb-16 sm:pt-0 lg:px-8 lg:pt-0">
      {isPreview ? (
        <div className="mb-6 rounded-lg border border-border-strong bg-card px-4 py-3 text-sm">
          <p className="font-medium text-foreground">
            {isDraft
              ? "Draft course — author preview"
              : previewMode
                ? "In review — reviewer preview"
                : "Unpublished course — preview"}
          </p>
          <p className="text-muted-foreground">
            This course is currently in revision and not visible in the public catalog.
          </p>
        </div>
      ) : null}

      <header className="max-w-3xl space-y-3">
        <p className="text-sm text-muted-foreground">
          {course.category} · <span className="capitalize">{course.level}</span>
          {course.estimated_hours > 0 && ` · ${course.estimated_hours} ${course.estimated_hours === 1 ? "hour" : "hours"}`} · {course.language}
        </p>
        <h1 className="break-words font-display text-h1 text-foreground">{course.title}</h1>
        <p className="break-words text-muted-foreground">{course.subtitle}</p>
        <p className="text-sm text-muted-foreground">
          {instructorLine}
          {course.review_count > 0 && ` · ${course.rating.toFixed(1)} from ${course.review_count.toLocaleString()} reviews`}
          {course.enrolled_count > 0 && ` · ${course.enrolled_count.toLocaleString()} enrolled`}
        </p>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <aside aria-label="Enrollment" className="flex flex-col gap-4 rounded-lg border border-border bg-card p-6 lg:sticky lg:top-24 lg:order-2">
          {enrollment ? (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <span className="font-medium text-foreground">Your progress</span>
                <span className="text-foreground">{progressPct}%</span>
              </div>
              <Progress value={progressPct} aria-label="Course progress" />
              <p className="text-xs text-muted-foreground">
                {completedCount} of {allLessons.length} lessons finished
              </p>
            </div>
          ) : null}

          <p className="font-display text-h2 text-foreground">
            {isFree ? "Free" : formatMarketPrice(course.price_cents)}
          </p>

          {!isEnrolledUser ? (
            <Button className="w-full" asChild>
              <Link href={`/login?next=${encodeURIComponent(`/courses/${course.id}/learn`)}`}>
                {isFree ? "Sign in to Enroll (Free)" : "Sign in to Enroll"}
              </Link>
            </Button>
          ) : progressLoading || (ownedQuery.isLoading && !isFree) ? (
            <Button disabled className="w-full">
              <LoaderCircle className="animate-spin" />
              Checking enrollment…
            </Button>
          ) : isUnpaid(progressError) ? (
            <LockedState />
          ) : progressError || (ownedQuery.isError && !isFree) ? (
            <ErrorState title="Access status unavailable" message="Please refresh to retry." className="p-3" />
          ) : enrollment ? (
            <Button asChild className="w-full">
              <Link href={`/courses/${course.id}/learn`}>
                {enrollment.progress_pct > 0 ? "Continue Course" : "Start Course"}
              </Link>
            </Button>
          ) : isPreview ? (
            <Button disabled className="w-full">
              {isDraft ? "Draft — Not Enrollable" : "In Review — Not Enrollable"}
            </Button>
          ) : AUTH_MODE === "demo" && !isFree && !owned ? (
            <div className="space-y-2">
              <BuyNowButton productId={course.id} className="h-11 w-full" />
              <AddToCartButton productId={course.id} className="h-11 w-full" />
            </div>
          ) : isUnpaid(enrollMutation.error) ? (
            <LockedState />
          ) : (
            <Button className="w-full" disabled={enrollMutation.isPending} onClick={() => enrollMutation.mutate()}>
              {enrollMutation.isPending ? (
                <>
                  <LoaderCircle className="animate-spin" />
                  Enrolling…
                </>
              ) : isFree ? (
                "Enroll for Free"
              ) : (
                "Enroll"
              )}
            </Button>
          )}
          {!isPreview && <SaveButton kind="course" id={course.id} />}
        </aside>

        <Tabs defaultValue="overview" className="min-w-0 gap-6 lg:order-1">
          <TabsList variant="line" className="justify-start border-b border-border">
            <TabsTrigger value="overview" className="px-4 text-muted-foreground">Overview</TabsTrigger>
            <TabsTrigger value="syllabus" className="px-4 text-muted-foreground">
              Syllabus ({allLessons.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-8">
            <section className="space-y-3">
              <h2 className="font-display text-h3 text-foreground">About this course</h2>
              <p className="whitespace-pre-line break-words text-base text-muted-foreground">{course.description}</p>
            </section>

            {!isPreview && <CourseReviews courseId={course.id} />}

            {relatedCourses.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-h3 text-foreground">More in {course.category}</h2>
                <ul className="divide-y divide-border rounded-lg border border-border bg-card">
                  {relatedCourses.map((rel) => (
                    <li key={rel.id}>
                      <Link href={`/courses/${rel.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-surface-2">
                        <span className="font-medium text-foreground">{rel.title}</span>
                        <span className="text-xs text-muted-foreground">
                          <span className="capitalize">{rel.level}</span> · {rel.durationHours}h
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Button variant="outline" asChild>
                  <Link href={`/courses?category=${encodeURIComponent(course.category)}`}>View all</Link>
                </Button>
              </section>
            )}
          </TabsContent>

          <TabsContent value="syllabus" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-h3 text-foreground">Syllabus</h2>
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" onClick={() => toggleAllSections(!allCollapsed)}>
                  {allCollapsed ? "Expand all" : "Collapse all"}
                </Button>
                <Button variant="outline" onClick={downloadSyllabus}>
                  <Download aria-hidden="true" />
                  Download Syllabus
                </Button>
              </div>
            </div>

            {course.syllabus.map((section) => {
              const isCollapsed = Boolean(collapsedSections[section.id]);
              const sectionCompleted = section.lessons.filter((l) => completedSet.has(l.id)).length;
              return (
                <div key={section.id} className="rounded-lg border border-border bg-card">
                  <h3>
                    <button
                      type="button"
                      onClick={() => toggleSection(section.id)}
                      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-4 py-3 text-left hover:bg-surface-2"
                      aria-expanded={!isCollapsed}
                    >
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-semibold text-foreground">{section.title}</span>
                        <span className="block font-sans text-xs font-normal text-muted-foreground">
                          {section.lessons.length} lessons
                          {enrollment && sectionCompleted > 0 && ` · ${sectionCompleted} completed`}
                        </span>
                      </span>
                      {isCollapsed ? (
                        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      ) : (
                        <ChevronUp className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      )}
                    </button>
                  </h3>
                  {!isCollapsed && (
                    <div className="divide-y divide-border border-t border-border">
                      {section.lessons.map((lesson, li) => (
                        <LessonRow
                          key={lesson.id}
                          lesson={lesson}
                          index={li}
                          completed={completedSet.has(lesson.id)}
                          onPreview={
                            // Backend mode has nothing to preview before enrolling.
                            lesson.isPreview && (enrollment || AUTH_MODE === "demo")
                              ? () => {
                                  if (enrollment) {
                                    router.push(`/courses/${course.id}/learn`);
                                  } else {
                                    toast.info(`Previewing: ${lesson.title}`);
                                  }
                                }
                              : undefined
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </TabsContent>
        </Tabs>
      </div>
    </PageContainer>
  );
}
