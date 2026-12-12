"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  FlaskConical,
  HelpCircle,
  Info,
  Layers,
  Lightbulb,
  LoaderCircle,
  PlayCircle,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";

import type { Course, CourseLesson } from "@/lib/contracts/content";
import {
  getCourseProgress,
  recordProgress,
} from "@/lib/data/demo/content";
import { useSession } from "@/components/providers/session-provider";
import { useAnnounce } from "@/components/providers/live-region-provider";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/shared/error-state";
import { cn } from "@/lib/utils";
import { PlayerNotes } from "@/components/courses/player-notes";
import { CertificateDialog } from "@/components/courses/certificate-dialog";
import { recordEarnedCertificate } from "@/lib/data/learning-paths";
import { feedback } from "@/lib/feedback";
import { getCourseSkillBuildMeta } from "@/lib/courses/skillbuild-helpers";
import { CourseInfoPanel } from "@/components/courses/course-info-panel";
import {
  SkillBuildArticleBody,
  SkillBuildLabSandbox,
  SkillBuildKnowledgeCheck,
} from "@/components/courses/player/skillbuild-blocks";

function PlayerSkeleton() {
  return (
    <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-border bg-secondary/30">
      <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
    </div>
  );
}

function getLessonActivityDetails(lesson: CourseLesson) {
  const title = lesson.title.toLowerCase();
  if (title.includes("lab") || title.includes("hands-on")) {
    return {
      type: "lab",
      label: "Hands-on Builder Lab",
      icon: <FlaskConical className="size-4 text-foreground" />,
      badgeClass: "border-border bg-secondary text-foreground",
    };
  }
  if (title.includes("assessment") || title.includes("capstone") || title.includes("final")) {
    return {
      type: "assessment" as const,
      label: "Graded Final Assessment (10 Questions)",
      icon: <Award className="size-4 text-foreground" />,
      badgeClass: "border-border bg-secondary text-foreground font-bold",
    };
  }
  if (title.includes("quiz") || title.includes("knowledge check")) {
    return {
      type: "quiz" as const,
      label: "Module Quiz (10 Questions)",
      icon: <Lightbulb className="size-4 text-foreground" />,
      badgeClass: "border-border bg-secondary text-foreground",
    };
  }
  if (lesson.kind === "article") {
    return {
      type: "guide",
      label: "Interactive Concept Guide",
      icon: <FileText className="size-4 text-foreground" />,
      badgeClass: "border-border bg-surface-2 text-foreground",
    };
  }
  return {
    type: "video",
    label: "Multimedia Lecture",
    icon: <PlayCircle className="size-4 text-foreground" />,
    badgeClass: "border-border bg-surface-2 text-foreground",
  };
}

/** Main LMS Player Component built to Zapsters Enterprise Standards */
export function PlayerClient({ course }: { course: Course }) {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const announce = useAnnounce();
  const userId = user?.id ?? "";

  const allLessons = React.useMemo(
    () => course.syllabus.flatMap((section) => section.lessons),
    [course.syllabus],
  );
  const [pickedLessonId, setPickedLessonId] = React.useState<string | null>(null);
  const [collapsedSections, setCollapsedSections] = React.useState<Record<string, boolean>>({});
  const [lessonSearch, setLessonSearch] = React.useState("");
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const [certificateOpen, setCertificateOpen] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<"content" | "overview" | "lab" | "quiz" | "resources" | "notes">("content");

  const meta = React.useMemo(() => getCourseSkillBuildMeta(course), [course]);

  const {
    data: progress,
    isLoading: progressLoading,
    isError: progressError,
  } = useQuery({
    queryKey: ["course-progress", course.id, userId],
    queryFn: () => getCourseProgress(course.id, userId),
    enabled: Boolean(userId),
  });

  const enrollment = progress?.enrollment ?? null;
  const completedLessonIds = progress?.completed_lesson_ids;
  const completedSet = React.useMemo(
    () => new Set(completedLessonIds ?? []),
    [completedLessonIds],
  );

  const activeLesson =
    allLessons.find((l) => l.id === pickedLessonId) ??
    allLessons.find((l) => l.id === enrollment?.last_lesson_id) ??
    allLessons[0];
  const activeLessonIndex = activeLesson ? allLessons.findIndex((l) => l.id === activeLesson.id) : -1;
  const previousLesson = activeLessonIndex > 0 ? allLessons[activeLessonIndex - 1] ?? null : null;
  const nextLesson = activeLessonIndex >= 0 && activeLessonIndex < allLessons.length - 1 ? allLessons[activeLessonIndex + 1] ?? null : null;

  const currentSection = course.syllabus.find((sec) =>
    sec.lessons.some((l) => l.id === activeLesson?.id),
  );

  const activityDetails = activeLesson ? getLessonActivityDetails(activeLesson) : null;
  const isQuizOrAssessment = activityDetails?.type === "quiz" || activityDetails?.type === "assessment";
  const isFinalAssessment = activityDetails?.type === "assessment";

  const priorLessons = React.useMemo(
    () =>
      allLessons.filter(
        (l) =>
          !l.title.toLowerCase().includes("final assessment") &&
          !l.title.toLowerCase().includes("final comprehensive"),
      ),
    [allLessons],
  );

  const completedPriorCount = React.useMemo(
    () => priorLessons.filter((l) => completedSet.has(l.id)).length,
    [priorLessons, completedSet],
  );

  const areAllPriorModulesComplete =
    priorLessons.length > 0 && completedPriorCount >= priorLessons.length;

  const firstIncompleteLesson = React.useMemo(
    () => priorLessons.find((l) => !completedSet.has(l.id)) ?? null,
    [priorLessons, completedSet],
  );

  const [readingProgress, setReadingProgress] = React.useState(0);
  const mainRef = React.useRef<HTMLElement | null>(null);
  const contentContainerRef = React.useRef<HTMLDivElement | null>(null);
  const sentinelRef = React.useRef<HTMLDivElement | null>(null);
  const completedLessonIdsRef = React.useRef<Set<string>>(new Set());

  React.useEffect(() => {
    if (progress?.completed_lesson_ids) {
      progress.completed_lesson_ids.forEach((id) => completedLessonIdsRef.current.add(id));
    }
  }, [progress?.completed_lesson_ids]);

  const progressMutation = useMutation({
    mutationFn: (input: { lessonId: string; completed: boolean }) =>
      recordProgress({
        courseId: course.id,
        lessonId: input.lessonId,
        userId,
        position_seconds: 1,
        completed: input.completed,
      }),
    onSuccess: (updatedEnrollment, input) => {
      queryClient.invalidateQueries({
        queryKey: ["course-progress", course.id, userId],
      });
      if (input.completed) {
        announce("Topic marked complete and verified");
        feedback.success();
        feedback.xp(25);
        toast.success("Topic marked complete", { position: "top-center" });
      }
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const isActiveCompleted = activeLesson ? completedSet.has(activeLesson.id) : false;

  const completeCurrentLesson = React.useCallback(() => {
    if (!activeLesson) return;
    if (completedSet.has(activeLesson.id)) return;
    if (completedLessonIdsRef.current.has(activeLesson.id)) return;
    if (progressMutation.isPending) return;

    completedLessonIdsRef.current.add(activeLesson.id);
    progressMutation.mutate({ lessonId: activeLesson.id, completed: true });
  }, [activeLesson, completedSet, progressMutation]);

  // Scroll back to top on lesson switch
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    mainRef.current?.scrollTo({ top: 0, behavior: "instant" });

    const rafId = requestAnimationFrame(() => {
      if (activeLesson && completedSet.has(activeLesson.id)) {
        setReadingProgress(100);
      } else {
        setReadingProgress(0);
      }
    });

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [activeLesson, completedSet]);

  // Track scroll depth and automatically update progress when scrolling down content
  React.useEffect(() => {
    if (!activeLesson || completedSet.has(activeLesson.id)) return;

    const computeProgress = () => {
      const contentEl = contentContainerRef.current;
      if (!contentEl) return;

      const rect = contentEl.getBoundingClientRect();
      const windowHeight = window.innerHeight;
      const headerOffset = 56;
      const contentHeight = rect.height;
      const visibleHeight = windowHeight - headerOffset;

      if (contentHeight <= visibleHeight + 40) {
        setReadingProgress(100);
        if (!isQuizOrAssessment) {
          completeCurrentLesson();
        }
        return;
      }

      const scrolled = Math.max(0, headerOffset - rect.top);
      const maxScrollable = contentHeight - visibleHeight;
      const windowPct = Math.min(100, Math.max(0, Math.round((scrolled / maxScrollable) * 100)));

      const mainEl = mainRef.current;
      const containerPct =
        mainEl && mainEl.scrollHeight > mainEl.clientHeight
          ? Math.min(
              100,
              Math.max(
                0,
                Math.round((mainEl.scrollTop / (mainEl.scrollHeight - mainEl.clientHeight)) * 100),
              ),
            )
          : 0;

      const finalPct = Math.max(windowPct, containerPct);
      setReadingProgress((prev) => (finalPct > prev ? finalPct : prev));

      if (!isQuizOrAssessment && finalPct >= 75) {
        completeCurrentLesson();
      }
    };

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && sentinelRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setReadingProgress(100);
              if (!isQuizOrAssessment) {
                completeCurrentLesson();
              }
            }
          }
        },
        {
          root: null,
          rootMargin: "0px 0px 80px 0px",
          threshold: 0.1,
        },
      );
      observer.observe(sentinelRef.current);
    }

    const mainEl = mainRef.current;
    window.addEventListener("scroll", computeProgress, { passive: true });
    window.addEventListener("resize", computeProgress, { passive: true });
    if (mainEl) {
      mainEl.addEventListener("scroll", computeProgress, { passive: true });
    }

    computeProgress();

    return () => {
      window.removeEventListener("scroll", computeProgress);
      window.removeEventListener("resize", computeProgress);
      if (mainEl) {
        mainEl.removeEventListener("scroll", computeProgress);
      }
      if (observer) {
        observer.disconnect();
      }
    };
  }, [activeLesson, completedSet, completeCurrentLesson, isQuizOrAssessment]);
  const isCourseComplete =
    enrollment?.status === "completed" ||
    (allLessons.length > 0 && completedSet.size >= allLessons.length);

  React.useEffect(() => {
    if (!isCourseComplete || !user) return;
    const credentialId = `cred-${course.id.slice(0, 8).toLowerCase()}-${course.id.length}`;
    recordEarnedCertificate({
      credentialId,
      userId: user.id,
      learnerName: user.display_name,
      courseId: course.id,
      courseTitle: course.title,
      category: course.category,
      completedAt: enrollment?.updated_at ?? new Date().toISOString(),
      ceus: meta.badgeInfo.ceuCredits,
      verificationUrl: `/rank/verify/${credentialId}`,
    });
  }, [course.category, course.id, course.title, enrollment?.updated_at, isCourseComplete, meta.badgeInfo.ceuCredits, user]);

  const filteredLessons = React.useMemo(() => {
    const q = lessonSearch.trim().toLowerCase();
    if (!q) return null;
    return new Set(
      allLessons.filter((l) => l.title.toLowerCase().includes(q)).map((l) => l.id),
    );
  }, [lessonSearch, allLessons]);

  if (progressLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <PlayerSkeleton />
      </div>
    );
  }

  if (progressError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <ErrorState
          title="Could not load course progress"
          message="Please refresh the page to try again."
        />
      </div>
    );
  }

  const downloadResources = () => {
    const text = [
      `ZAPSTERS ENTERPRISE ACADEMY — OFFICIAL STUDY GUIDE & REFERENCE`,
      `ACCREDITED UNDER ZAPSTERS ENTERPRISE STANDARDS`,
      `=============================================================`,
      `COURSE:         ${course.title}`,
      `COURSE CODE:    ${meta.courseCode}`,
      `CURRENT TOPIC:  ${activeLesson?.title ?? "Overview"}`,
      `=============================================================`,
      ``,
      `QUICK CLI REFERENCE CHEATSHEET:`,
      `* zapster iam get-account-summary`,
      `* zapster storage get-bucket-encryption --bucket <bucket-name>`,
      `* zapster kms list-keys`,
      `* zapster telemetry describe-audit-trails`,
      ``,
      `ARCHITECTURE DESIGN RULES:`,
      `1. Least privilege: No wildcard (*) in IAM actions or resources.`,
      `2. Redundancy: Minimum 2 Availability Zones for all compute nodes.`,
      `3. Key Rotation: Customer-managed KMS keys rotated automatically.`,
      `4. Telemetry: Audit streams must have at least 365-day retention.`,
    ].join("\n");

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${meta.courseCode}-study-guide.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success("Study guide downloaded!");
  };

  return (
    <div className="flex h-full flex-col bg-background text-foreground overflow-hidden">
      {/* Enterprise LMS Header Bar (AWS Skill Builder & IBM SkillsBuild standard) */}
      <header className="shrink-0 flex h-14 items-center justify-between border-b border-border bg-card px-4 sm:px-6 relative z-20">
        {/* Left: Breadcrumbs & Back link */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={`/courses/${course.id}`}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground font-medium shrink-0"
          >
            <ArrowLeft className="size-3.5" />
            <span className="hidden md:inline font-semibold">Course Overview</span>
          </Link>
          <span className="text-border">/</span>
          <div className="flex items-center gap-2 truncate text-xs">
            <Badge variant="outline" className="font-mono text-foreground font-semibold text-[10px] border-border bg-secondary hidden sm:inline-flex">
              {meta.courseCode}
            </Badge>
            <span className="text-muted-foreground truncate hidden lg:inline">
              {currentSection?.title ?? course.title}
            </span>
            <span className="text-border hidden lg:inline">/</span>
            <span className="font-semibold text-foreground truncate">
              {activeLesson?.title ?? "Lesson"}
            </span>
          </div>
        </div>

        {/* Right: Progress Bar & Actions */}
        <div className="flex items-center gap-3 shrink-0">
          {enrollment && (
            <div className="hidden sm:flex items-center gap-2.5">
              <span className="text-xs font-medium text-muted-foreground">
                {completedSet.size}/{allLessons.length} Topics ({enrollment.progress_pct}%)
              </span>
              <Progress value={enrollment.progress_pct} className="w-20 h-1.5 bg-muted" indicatorClassName="bg-primary" />
            </div>
          )}

          <Button
            size="sm"
            variant={activeTab === "overview" ? "default" : "outline"}
            onClick={() => setActiveTab(activeTab === "overview" ? "content" : "overview")}
            className="text-xs gap-1.5"
          >
            <Info className="size-3.5" />
            <span className="hidden md:inline">Course Info</span>
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSidebarOpen((prev) => !prev)}
            className="text-xs lg:hidden"
            aria-label="Toggle curriculum navigation"
          >
            {sidebarOpen ? <X className="size-4" /> : <Layers className="size-4" />}
          </Button>
        </div>

        {/* Scroll-based Reading Progress Line */}
        <div className="absolute inset-x-0 bottom-0 h-0.5 bg-border/40 overflow-hidden">
          <div
            className="h-full transition-[width] duration-150 ease-out bg-primary"
            style={{ width: `${isActiveCompleted ? 100 : readingProgress}%` }}
          />
        </div>
      </header>

      {/* Main LMS Layout: Left Drawer (Curriculum) + Right Learning Canvas */}
      <div className="flex flex-1 min-h-0 items-stretch overflow-hidden relative">
        {/* Mobile backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-foreground/40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Left Drawer / Table of Contents (Pinned Sidebar) */}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 flex w-[calc(100vw-2.5rem)] max-w-80 flex-col border-r border-border bg-card transition-transform duration-200 lg:static lg:w-[340px] lg:max-w-none lg:h-full lg:translate-x-0 shrink-0",
            sidebarOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          {/* Drawer Header with Course Code & Progress */}
          <div className="shrink-0 bg-card p-4 border-b border-border space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-foreground font-mono px-2 py-0.5 rounded bg-secondary border border-border">
                {meta.courseCode}
              </span>
              <span className="text-[11px] font-bold text-muted-foreground font-mono">
                {enrollment?.progress_pct ?? 0}% COMPLETED
              </span>
            </div>
            <h2 className="font-display text-sm font-bold text-foreground line-clamp-1">
              {course.title}
            </h2>
            <Progress
              value={enrollment?.progress_pct ?? 0}
              className="h-1.5 bg-muted"
              indicatorClassName="bg-primary"
            />
          </div>

          {/* Search Box */}
          <div className="shrink-0 p-3 border-b border-border bg-surface-1">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
              <input
                type="text"
                aria-label="Search topics and labs"
                placeholder="Search topics & labs..."
                value={lessonSearch}
                onChange={(e) => setLessonSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-border bg-card text-xs text-foreground placeholder:text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>

          {/* Curriculum Module Accordion */}
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 p-2">
            {course.syllabus.map((section, si) => {
              const isCollapsed = collapsedSections[section.id] === true;
              const sectionCompleted = section.lessons.filter((l) => completedSet.has(l.id)).length;

              return (
                <div key={section.id} className="rounded-xl overflow-hidden border border-border/50">
                  {/* Module Header Button */}
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedSections((prev) => ({
                        ...prev,
                        [section.id]: !isCollapsed,
                      }))
                    }
                    className="w-full flex items-center justify-between p-3.5 text-left transition-colors hover:bg-surface-2 bg-card"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ChevronDown
                        className={cn(
                          "size-3.5 text-muted-foreground shrink-0 transition-transform",
                          isCollapsed && "-rotate-90",
                        )}
                      />
                      <div className="truncate">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block font-mono">
                          Module {si + 1}
                        </span>
                        <span className="text-xs font-semibold text-foreground truncate block">
                          {section.title}
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                      {sectionCompleted}/{section.lessons.length}
                    </span>
                  </button>

                  {/* Module Topics */}
                  {!isCollapsed && (
                    <div className="bg-surface-1/40 space-y-0.5 p-1">
                      {section.lessons.map((lesson) => {
                        if (filteredLessons && !filteredLessons.has(lesson.id)) return null;

                        const active = lesson.id === activeLesson?.id;
                        const done = completedSet.has(lesson.id);
                        const details = getLessonActivityDetails(lesson);

                        return (
                          <button
                            key={lesson.id}
                            type="button"
                            onClick={() => {
                              setPickedLessonId(lesson.id);
                              setActiveTab("content");
                              if (window.innerWidth < 1024) setSidebarOpen(false);
                              if (typeof window !== "undefined") {
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }
                              mainRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                            className={cn(
                              "w-full flex items-center justify-between p-3 text-left transition-colors text-xs relative",
                              active
                                ? "bg-primary/10 text-foreground font-semibold before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-primary"
                                : "text-muted-foreground hover:bg-surface-2 hover:text-foreground",
                            )}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 pr-2">
                              <span className="shrink-0">{details.icon}</span>
                              <span className="truncate">{lesson.title}</span>
                            </div>

                            {done ? (
                              <Check className="size-4 shrink-0 text-foreground stroke-[2.5]" />
                            ) : (
                              <span className="size-4 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center Learning Canvas */}
        <section ref={mainRef} aria-label="Lesson content" className="flex flex-1 min-h-0 flex-col overflow-y-auto">
          {activeLesson && (
            <div ref={contentContainerRef} className="p-4 sm:p-8 lg:p-10 max-w-5xl mx-auto w-full space-y-6">
              {/* MAIN CONTENT REGION */}
              {isQuizOrAssessment ? (
                /* QUIZ / FINAL ASSESSMENT VIEW */
                isFinalAssessment && !areAllPriorModulesComplete ? (
                  /* Prerequisite locked gate for Final Assessment */
                  <div className="rounded-xl border border-border bg-card p-6 sm:p-8 space-y-5 shadow-xs">
                    <div className="flex items-start gap-4">
                      <ShieldCheck className="size-6 text-foreground shrink-0 mt-0.5" />
                      <div className="space-y-1.5 flex-1">
                        <Badge variant="outline" className="border-border bg-secondary text-foreground text-xs font-semibold">
                          Prerequisite Gate · All Modules Required
                        </Badge>
                        <h3 className="font-display text-2xl font-bold text-foreground">
                          Final Certification Assessment is Locked
                        </h3>
                        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-2xl">
                          To take the Comprehensive Final Assessment and earn your credential, you must complete all preceding module topics and their 10-question quizzes.
                        </p>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-border bg-surface-1 space-y-2">
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span className="text-foreground">Module Curriculum Completion</span>
                        <span className="text-foreground font-mono font-bold">
                          {completedPriorCount} of {priorLessons.length} Topics Completed ({Math.round((completedPriorCount / Math.max(1, priorLessons.length)) * 100)}%)
                        </span>
                      </div>
                      <Progress
                        value={(completedPriorCount / Math.max(1, priorLessons.length)) * 100}
                        className="h-2 bg-muted"
                        indicatorClassName="bg-primary"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      {firstIncompleteLesson && (
                        <Button
                          onClick={() => {
                            setPickedLessonId(firstIncompleteLesson.id);
                            setActiveTab("content");
                            if (typeof window !== "undefined") {
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }
                            mainRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="font-bold text-xs gap-1.5"
                        >
                          <span>Resume Incomplete Topics ({firstIncompleteLesson.title})</span>
                          <ArrowRight className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Directly render the 10-Question Quiz / Final Assessment on the course page! */
                  <div className="space-y-6">
                    <SkillBuildKnowledgeCheck
                      course={course}
                      lesson={activeLesson}
                      onPassed={completeCurrentLesson}
                    />
                  </div>
                )
              ) : (
                /* REGULAR LEARNING TOPIC VIEW (Guide / Cloud Lab / Resources / Notes) */
                <>
                  {activeTab === "overview" && (
                    <div className="space-y-6">
                      <CourseInfoPanel
                        course={course}
                        onStartTopic={(lessonId) => {
                          setPickedLessonId(lessonId);
                          setActiveTab("content");
                          if (typeof window !== "undefined") {
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }
                          mainRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      />
                    </div>
                  )}

                  {activeTab === "content" && (
                    <div className="space-y-6">
                      {activityDetails?.type === "lab" ? (
                        <SkillBuildLabSandbox
                          course={course}
                          lesson={activeLesson}
                          onCompleteLab={completeCurrentLesson}
                        />
                      ) : (
                        <SkillBuildArticleBody lesson={activeLesson} course={course} />
                      )}
                    </div>
                  )}

                  {activeTab === "lab" && (
                    <div className="space-y-6">
                      <SkillBuildLabSandbox
                        course={course}
                        lesson={activeLesson}
                        onCompleteLab={completeCurrentLesson}
                      />
                    </div>
                  )}

                  {activeTab === "resources" && (
                    <div className="space-y-6">
                      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
                        <div className="flex items-center gap-2 text-foreground font-bold text-base">
                          <Download className="size-5 text-foreground" />
                          <h3>Course Resources, Whitepapers & Cheatsheets</h3>
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                          Download supplementary technical blueprints, security configuration checklists, and examination blueprints for {course.title}.
                        </p>

                        <div className="grid sm:grid-cols-2 gap-3 pt-2">
                          <div className="p-4 rounded-xl border border-border bg-surface-1 flex items-start justify-between gap-3">
                            <div>
                              <h4 className="text-sm font-semibold text-foreground">
                                Official Technical Study Guide
                              </h4>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                Comprehensive CLI commands & security architecture notes.
                              </p>
                            </div>
                            <Button size="sm" variant="outline" onClick={downloadResources} className="text-xs shrink-0">
                              <Download className="size-3.5 mr-1" />
                              Download
                            </Button>
                          </div>

                          <div className="p-4 rounded-xl border border-border bg-surface-1 flex items-start justify-between gap-3">
                            <div>
                              <h4 className="text-sm font-semibold text-foreground">
                                CIS Benchmark & Compliance Checklist
                              </h4>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                Verification checklist for IAM, S3, and workload policies.
                              </p>
                            </div>
                            <Button size="sm" variant="outline" onClick={downloadResources} className="text-xs shrink-0">
                              <Download className="size-3.5 mr-1" />
                              Download
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === "notes" && (
                    <div className="space-y-6">
                      <PlayerNotes
                        key={activeLesson.id}
                        courseId={course.id}
                        lessonId={activeLesson.id}
                        lessonTitle={activeLesson.title}
                      />
                    </div>
                  )}
                </>
              )}

              {/* Lesson Completion Status Alert */}
              {isActiveCompleted && (
                <div className="flex items-center gap-3 rounded-xl border border-border bg-secondary/30 p-4 text-foreground">
                  <CheckCircle2 className="size-5 shrink-0 text-foreground" />
                  <div className="text-xs sm:text-sm">
                    <p className="font-semibold text-foreground">
                      Topic Completed & Verified
                    </p>
                    <p className="text-muted-foreground text-xs mt-0.5">
                      Your progress has been synchronized to your learning record.
                    </p>
                  </div>
                </div>
              )}

              {/* Course Complete Milestone Banner */}
              {isCourseComplete && (
                <div className="rounded-xl border border-border bg-card p-6 sm:p-8 space-y-4 shadow-xs">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <Badge variant="outline" className="text-xs border-border bg-secondary text-foreground font-bold mb-2">
                        Milestone Unlocked · Credential Ready
                      </Badge>
                      <h3 className="font-display text-2xl font-bold text-foreground">
                        Congratulations! You have completed {course.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl">
                        You have met all curriculum requirements and passed the scenario knowledge check. Your official digital credential is ready to be claimed and shared to LinkedIn / Credly.
                      </p>
                    </div>
                    <Award className="size-10 text-foreground shrink-0" />
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Button variant="default" className="text-xs" onClick={() => setCertificateOpen(true)}>
                      <Award className="size-3.5 mr-1.5" />
                      View &amp; Download Certificate
                    </Button>
                    <Button variant="outline" asChild className="text-xs">
                      <Link href="/courses">Explore More Courses <ArrowRight className="size-3.5 ml-1" /></Link>
                    </Button>
                  </div>
                  <CertificateDialog
                    open={certificateOpen}
                    onOpenChange={setCertificateOpen}
                    course={course}
                    learnerName={user?.display_name ?? "Learner"}
                  />
                </div>
              )}

              {/* Reading Sentinel at the end of the content */}
              <div ref={sentinelRef} className="h-2 w-full" aria-hidden="true" />

              {/* Bottom Navigation Strip (Previous / Next Topic) */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-6">
                {previousLesson ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPickedLessonId(previousLesson.id);
                      setActiveTab("content");
                      if (typeof window !== "undefined") {
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }
                      mainRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="text-xs gap-1.5"
                  >
                    <ArrowLeft className="size-3.5" />
                    Previous Topic
                  </Button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-3">
                  {/* Reading / Auto-completion / Quiz status */}
                  {isActiveCompleted ? (
                    <div className="flex items-center gap-1.5 text-xs text-foreground font-medium">
                      <CheckCircle2 className="size-3.5 text-foreground" />
                      <span>{isQuizOrAssessment ? "Assessment Passed" : "Topic Completed"}</span>
                    </div>
                  ) : isQuizOrAssessment ? (
                    <div className="flex items-center gap-1.5 text-xs text-foreground font-medium">
                      <Lightbulb className="size-3.5" />
                      <span>Pass quiz (&ge; 80%) to complete</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <ArrowDown className="size-3.5 text-foreground" />
                      <span>Scroll to complete ({readingProgress}%)</span>
                    </div>
                  )}

                  {nextLesson ? (
                    <Button
                      size="sm"
                      onClick={() => {
                        setPickedLessonId(nextLesson.id);
                        setActiveTab("content");
                        if (typeof window !== "undefined") {
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }
                        mainRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="font-bold text-xs gap-1.5"
                    >
                      <span>Next Topic</span>
                      <ArrowRight className="size-3.5" />
                    </Button>
                  ) : isCourseComplete ? (
                    <Button
                      size="sm"
                      variant="outline"
                      asChild
                      className="font-bold text-xs gap-1.5"
                    >
                      <Link href="/courses">
                        <span>Browse Courses</span>
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
