"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { m as motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Flame,
  GitBranch,
  Play,
  Trophy,
} from "lucide-react";

import { usePathTeasers } from "@/components/learning/use-path-teasers";
import { AUTH_MODE } from "@/lib/config";
import { isAvailable, REAL_BACKEND } from "@/lib/features";
import { listCertificates, listMyLearning, searchCatalog, type MyLearningItem } from "@/lib/fixtures/services/content";
import { listAssessments } from "@/lib/fixtures/services/assessment";
import {
  computePathProgress,
  listEarnedCertificates,
  listLearningPaths,
} from "@/lib/data/learning-paths";
import { getSaved } from "@/lib/fixtures/services/learner";
import { subscribeDemoStorage } from "@/lib/fixtures/store/storage";
import { mockLabSessions } from "@/lib/fixtures/seed/labs";
import { mockAttempts } from "@/lib/fixtures/seed/assessment";
import { mockSubmissions } from "@/lib/fixtures/seed/judge";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { LearningInsights } from "@/components/dashboard/learning-insights";
import { formatLocalDate } from "@/lib/format";

/** Certificates from the API, or from browser storage in demo mode. */
function useEarnedCertificates(userId: string) {
  const [local, setLocal] = React.useState(() => listEarnedCertificates(userId));
  React.useEffect(() => {
    const sync = () => setLocal(listEarnedCertificates(userId));
    sync();
    return subscribeDemoStorage(sync);
  }, [userId]);
  const remote = useQuery({
    queryKey: ["certificates", userId],
    queryFn: () => listCertificates(userId),
    enabled: REAL_BACKEND && Boolean(userId),
  });

  if (!REAL_BACKEND) {
    return local.map((cert) => ({
      id: cert.credentialId,
      href: cert.verificationUrl,
      title: cert.courseTitle,
      detail: `Issued ${formatLocalDate(cert.completedAt)} · ${cert.ceus} CEU`,
    }));
  }
  return (remote.data ?? []).map((cert) => ({
    id: cert.credential_id,
    href: "/certificates",
    title: cert.course_title,
    detail: `Issued ${formatLocalDate(cert.issued_at)}`,
  }));
}

function lessonCount(item: MyLearningItem): number {
  return item.course.total_lessons === 0
    ? 0
    : Math.round((item.course.total_lessons * item.enrollment.progress_pct) / 100);
}

function remainingTime(item: MyLearningItem): string {
  const hours = item.course.estimated_hours * (1 - item.enrollment.progress_pct / 100);
  const wholeHours = Math.floor(hours);
  const minutes = Math.round((hours - wholeHours) * 60);

  if (wholeHours === 0) return `${Math.max(1, minutes)} min left`;
  if (minutes === 0) return `${wholeHours}h left`;
  return `${wholeHours}h ${minutes}m left`;
}

function StatsRow({
  items,
  earnedCertsCount,
}: {
  items: MyLearningItem[];
  earnedCertsCount: number;
}) {
  const completed = items.filter((item) => item.enrollment.status === "completed").length;
  const active = items.filter((item) => item.enrollment.status !== "completed").length;
  const hoursLearned = items.reduce(
    (hours, item) => hours + item.course.estimated_hours * (item.enrollment.progress_pct / 100),
    0,
  );
  const formattedHours = Number.isInteger(hoursLearned)
    ? String(hoursLearned)
    : hoursLearned.toFixed(1);

  const stats = [
    { label: "Courses enrolled", value: items.length, icon: BookOpen },
    { label: "In progress", value: active, icon: Flame },
    { label: "Completed", value: completed, icon: Trophy },
    { label: "Certificates", value: earnedCertsCount, icon: Award },
    { label: "Hours learned", value: formattedHours, icon: Clock3 },
  ];

  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-border bg-card sm:grid-cols-3 lg:grid-cols-5">
      {stats.map((stat) => (
        <div key={stat.label} className="flex items-center gap-3 px-4 py-4 sm:px-5 sm:py-5">
          <stat.icon className="size-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <p className="font-display text-xl font-semibold tracking-tight tabular-nums">
              {stat.value}
            </p>
            <p className="truncate text-xs font-medium text-muted-foreground">
              {stat.label}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

function ContinueLearning({ item }: { item: MyLearningItem }) {
  const { enrollment, course } = item;
  const progress = Math.round(enrollment.progress_pct);
  const completedLessons = lessonCount(item);
  const totalLessons = course.total_lessons;
  const ctaLabel = progress > 0 ? "Resume course" : "Start course";

  return (
    <Card className="group relative overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-colors hover:border-border-strong">
      <div className="relative grid gap-7 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(250px,0.72fr)] lg:items-center lg:gap-12 lg:p-9">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="rounded-md border-border bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground">
              Continue learning
            </Badge>
            <Badge variant="outline" className="rounded-md px-2.5 py-1 text-xs font-medium">
              {course.category}
            </Badge>
          </div>

          <h3 className="mt-5 max-w-xl font-display text-2xl font-semibold leading-tight tracking-[-0.03em] sm:text-3xl">
            {course.title}
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Instructor: {course.instructor_name}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <Check className="size-4 text-foreground" />
              {completedLessons} / {totalLessons} lessons
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="size-4" />
              {remainingTime(item)}
            </span>
          </div>

          <div className="mt-5 max-w-xl">
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Course progress</span>
              <span className="font-display text-sm font-semibold tabular-nums text-foreground">
                {progress}%
              </span>
            </div>
            <Progress
              value={progress}
              className="h-2 rounded-full bg-secondary"
              indicatorClassName="bg-primary"
            />
          </div>

          <Button className="mt-7 rounded-lg px-4 shadow-xs" asChild>
            <Link href={`/courses/${course.id}/learn`}>
              <Play className="size-4 fill-current" />
              {ctaLabel}
              <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </Button>
        </div>

        <div className="relative flex min-h-[180px] items-end overflow-hidden rounded-xl border border-border bg-surface-1 p-5 lg:min-h-[220px] lg:p-6">
          <div className="absolute right-5 top-5 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium capitalize text-foreground">
            {course.level} level
          </div>
          <div className="relative z-10">
            <p className="text-xs font-semibold text-foreground">
              Active enrollment
            </p>
            <p className="mt-2 max-w-[17rem] font-display text-lg font-semibold leading-snug text-foreground">
              {course.subtitle}
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}

function EnrolledAndCompletedSection({ items }: { items: MyLearningItem[] }) {
  const [filter, setFilter] = React.useState<"all" | "active" | "completed">("all");
  const visible = items.filter((item) => {
    if (filter === "active") return item.enrollment.status !== "completed";
    if (filter === "completed") return item.enrollment.status === "completed";
    return true;
  });

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-semibold">Enrolled &amp; Completed Courses</h3>
          <p className="text-xs text-muted-foreground">
            All courses currently in your library with live completion tracking.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {(
            [
              ["all", `All (${items.length})`],
              ["active", `Active (${items.filter((i) => i.enrollment.status !== "completed").length})`],
              ["completed", `Completed (${items.filter((i) => i.enrollment.status === "completed").length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-11 rounded-md border px-4 text-xs font-medium transition-colors ${
                filter === key
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          No courses in this view yet.
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map(({ course, enrollment }) => {
            const isComplete = enrollment.status === "completed";
            return (
              <Card key={course.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>{course.category}</span>
                    <Badge variant="outline" className="text-xs">
                      {isComplete ? "Completed" : `${Math.round(enrollment.progress_pct)}%`}
                    </Badge>
                  </div>
                  <h4 className="mt-2 font-display text-base font-semibold leading-snug text-foreground">
                    {course.title}
                  </h4>
                  <p className="mt-1 text-xs text-muted-foreground">{course.instructor_name}</p>
                </div>

                <div className="mt-4 space-y-3">
                  <Progress
                    value={Math.round(enrollment.progress_pct)}
                    className="h-1.5 bg-secondary"
                    indicatorClassName="bg-primary"
                  />
                  <Button
                    variant={isComplete ? "outline" : "default"}
                    size="sm"
                    className="w-full"
                    asChild
                  >
                    <Link href={`/courses/${course.id}/learn`}>
                      {isComplete ? "Review Course" : "Continue"}
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}

function ActiveLearningPathsSection({
  userId,
  items,
}: {
  userId: string;
  items: MyLearningItem[];
}) {
  const teasers = usePathTeasers();
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => subscribeDemoStorage(() => setTick((t) => t + 1)), []);

  const pathCards = React.useMemo(() => {
    void tick;
    const enrollments = items.map((i) => i.enrollment);
    const labs = [...mockLabSessions.values()].filter((s) => s.user_id === userId);
    const attempts = [...mockAttempts.values()].filter((a) => a.user_id === userId);
    const solved = new Set(
      [...mockSubmissions.values()]
        .filter((s) => s.user_id === userId && s.verdict === "accepted")
        .map((s) => s.problem_id),
    );

    if (AUTH_MODE === "backend") return [];
    const all = listLearningPaths(false).map((path) => ({
      path,
      progress: computePathProgress(path, userId, enrollments, labs, attempts, solved),
    }));
    const active = all.filter((entry) => entry.progress.status !== "not-started");
    return active.length > 0 ? active : all.slice(0, 3);
  }, [items, tick, userId]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-semibold">Learning Paths</h3>
          <p className="text-xs text-muted-foreground">
            Track multi-course and lab progression across structured career pathways.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/learning-paths">
            All paths <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {/* Backend paths are lists of courses; progress is shown on the path page. */}
        {AUTH_MODE === "backend" &&
          teasers.slice(0, 3).map((path) => (
            <Card key={path.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
                    <GitBranch className="size-3.5" />
                    {path.category}
                  </span>
                  <Badge variant="outline" className="text-xs">
                    {path.difficulty}
                  </Badge>
                </div>
                <h4 className="mt-2 font-display text-base font-semibold text-foreground">
                  {path.title}
                </h4>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{path.summary}</p>
              </div>
              <div className="mt-4 space-y-2.5">
                <p className="text-xs text-muted-foreground">{path.size}</p>
                <Button variant="outline" size="sm" className="w-full" asChild>
                  <Link href={`/learning-paths/${path.id}`}>
                    Explore Path
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </div>
            </Card>
          ))}
        {pathCards.map(({ path, progress }) => (
          <Card key={path.id} className="flex flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
                  <GitBranch className="size-3.5" />
                  {path.category}
                </span>
                <Badge variant="outline" className="text-xs">
                  {progress.status === "completed"
                    ? "Completed"
                    : progress.status === "in-progress"
                      ? `${progress.progressPct}%`
                      : path.difficulty}
                </Badge>
              </div>
              <h4 className="mt-2 font-display text-base font-semibold text-foreground">
                {path.title}
              </h4>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{path.summary}</p>
            </div>
            <div className="mt-4 space-y-2.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>
                  {progress.completedCount} / {progress.totalCount} milestones
                </span>
                <span className="font-medium text-foreground">{progress.progressPct}%</span>
              </div>
              <Progress
                value={progress.progressPct}
                className="h-1.5 bg-secondary"
                indicatorClassName="bg-primary"
              />
              <Button variant="outline" size="sm" className="w-full" asChild>
                <Link href={`/learning-paths/${path.id}`}>
                  {progress.enrolled ? "Continue Path" : "Explore Path"}
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}

function SkillOverviewSection({ items }: { items: MyLearningItem[] }) {
  const domainProgress = React.useMemo(() => {
    const map = new Map<string, { totalPct: number; count: number }>();
    for (const item of items) {
      const cat = item.course.category;
      const cur = map.get(cat) ?? { totalPct: 0, count: 0 };
      cur.totalPct += item.enrollment.progress_pct;
      cur.count += 1;
      map.set(cat, cur);
    }
    return [...map.entries()].map(([domain, stats]) => ({
      domain,
      avgPct: Math.round(stats.totalPct / stats.count),
      courseCount: stats.count,
    }));
  }, [items]);

  if (domainProgress.length === 0) return null;

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-semibold">Skill Development Overview</h3>
          <p className="text-xs text-muted-foreground">
            Calculated directly from your enrolled and completed courses per technology domain.
          </p>
        </div>
        {isAvailable("/profile") && (
          <Button variant="ghost" size="sm" asChild>
            <Link href="/profile">
              Full competency matrix <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        )}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {domainProgress.map((d) => (
          <div key={d.domain} className="rounded-xl border border-border bg-surface-1 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">{d.domain}</span>
              <span className="font-medium tabular-nums text-foreground">{d.avgPct}%</span>
            </div>
            <Progress value={d.avgPct} className="h-1.5 bg-secondary" indicatorClassName="bg-primary" />
            <p className="text-xs text-muted-foreground">
              {d.courseCount} enrolled {d.courseCount === 1 ? "course" : "courses"}
            </p>
          </div>
        ))}
      </div>
    </Card>
  );
}

function UpcomingAssessmentsAndSavedSection({
  userId,
  enrolledIds,
}: {
  userId: string;
  enrolledIds: Set<string>;
}) {
  const certs = useEarnedCertificates(userId);

  const assessmentsQuery = useQuery({
    queryKey: ["assessments"],
    queryFn: () => listAssessments(),
  });

  const catalogQuery = useQuery({
    queryKey: ["dashboard-catalog"],
    queryFn: () => searchCatalog({ page: 1, pageSize: 30, sort: "popular" }),
  });

  const savedQuery = useQuery({ queryKey: ["saved", userId], queryFn: () => getSaved(userId) });

  const passedAssessmentIds = new Set(
    [...mockAttempts.values()]
      .filter((a) => a.user_id === userId && a.passed)
      .map((a) => a.assessment_id),
  );

  const upcomingAssessments = (assessmentsQuery.data ?? [])
    .filter((a) => !passedAssessmentIds.has(a.id))
    .slice(0, 3);

  const savedCourses = (savedQuery.data?.courses ?? []).slice(0, 3);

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
              <ClipboardCheck className="size-4" />
              Assessments
            </CardTitle>
            <Link href="/assessments" className="inline-flex min-h-11 items-center text-xs font-medium text-muted-foreground hover:text-foreground">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcomingAssessments.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {assessmentsQuery.data?.length ? "You have passed all currently available assessments." : "No assessments yet."}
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
                    <p className="text-xs text-muted-foreground">
                      {asm.estimated_minutes} min · {asm.passing_percent}% pass
                    </p>
                  </div>
                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Saved Courses */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Bookmark className="size-4" />
              Saved courses
            </CardTitle>
            <Link href="/saved" className="inline-flex min-h-11 items-center text-xs font-medium text-muted-foreground hover:text-foreground">
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {savedCourses.length === 0 ? (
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
                    <p className="text-xs text-muted-foreground">
                      {course.category} · {course.estimated_hours}h
                    </p>
                  </div>
                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Earned Certificates */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="size-4" />
              Earned certificates
            </CardTitle>
            <Link href={isAvailable("/profile") ? "/profile" : "/certificates"} className="inline-flex min-h-11 items-center text-xs font-medium text-muted-foreground hover:text-foreground">
              {isAvailable("/profile") ? "Profile" : "View all"}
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
                  key={cert.id}
                  href={cert.href}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-1 p-3 transition-colors hover:border-border-strong"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{cert.title}</p>
                    <p className="text-xs text-muted-foreground">{cert.detail}</p>
                  </div>
                  <CheckCircle2 className="size-4 shrink-0 text-foreground" />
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
            <Button variant="outline" size="sm" asChild>
              <Link href="/courses">
                Full catalog <ArrowRight className="size-3.5" />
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
                  <span className="text-xs font-medium text-muted-foreground">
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

function MyLearningSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-20 bg-card" />
        ))}
      </div>
      <Card className="h-[320px] bg-secondary/50 shadow-none" />
    </div>
  );
}

export function MyLearning() {
  const { user } = useSession();
  const reducedMotion = useReducedMotion() ?? false;
  const userId = user?.id ?? "";
  const certsCount = useEarnedCertificates(userId).length;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["my-learning", userId],
    queryFn: () => listMyLearning(userId),
    enabled: Boolean(userId),
  });

  const enrolledIds = React.useMemo(
    () => new Set((data ?? []).map((item) => item.enrollment.course_id)),
    [data],
  );

  return (
    <section className="mt-12 sm:mt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold text-muted-foreground">
            Your workspace
          </p>
          <h2 className="font-display text-h2">My learning</h2>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
            Continue active courses, track learning paths, and verify earned credentials.
          </p>
        </div>
        <Button variant="outline" size="sm" className="rounded-lg" asChild>
          <Link href="/courses">
            Browse catalog <ArrowRight />
          </Link>
        </Button>
      </div>

      <div className="mt-8">
        {!userId ? (
          <EmptyState
            icon={BookOpen}
            title="Sign in to see your learning"
            description="Your enrollments, learning paths, and earned certificates live here once you're signed in."
            primaryAction={
              <Button variant="default" size="sm" asChild>
                <Link href="/login">Sign in</Link>
              </Button>
            }
          />
        ) : isLoading ? (
          <MyLearningSkeleton />
        ) : isError ? (
          <ErrorState
            title="Couldn't load your courses"
            message={error instanceof Error ? error.message : "Your learning data is unavailable."}
            code="ENROLLMENTS_ERR"
            onRetry={() => refetch()}
          />
        ) : data ? (
          <div className="space-y-10">
            <StatsRow items={data} earnedCertsCount={certsCount} />

            {data.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No enrolled courses yet"
                description="Choose a structured learning path or enroll in your first course to start tracking progress."
                primaryAction={
                  <Button variant="default" size="sm" asChild>
                    <Link href="/learning-paths">
                      Explore Learning Paths <ArrowRight />
                    </Link>
                  </Button>
                }
                secondaryAction={
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/courses">Browse catalog</Link>
                  </Button>
                }
              />
            ) : (
              <>
                {(() => {
                  const featured =
                    data.find(
                      (item) =>
                        item.enrollment.status !== "completed" &&
                        item.enrollment.progress_pct > 0,
                    ) ??
                    data.find((item) => item.enrollment.status !== "completed") ??
                    data[0];
                  if (!featured) return null;
                  return (
                    <motion.div
                      initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                      animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                      transition={reducedMotion ? undefined : { duration: 0.35, ease: "easeOut" }}
                    >
                      <ContinueLearning item={featured} />
                    </motion.div>
                  );
                })()}

                <EnrolledAndCompletedSection items={data} />
                <SkillOverviewSection items={data} />
              </>
            )}

            <ActiveLearningPathsSection userId={userId} items={data} />
            <UpcomingAssessmentsAndSavedSection userId={userId} enrolledIds={enrolledIds} />
            {REAL_BACKEND ? null : <LearningInsights items={data} />}
          </div>
        ) : null}
      </div>
    </section>
  );
}
