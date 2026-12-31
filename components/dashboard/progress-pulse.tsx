"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, CheckCircle2, Flame, Target } from "lucide-react";

import { getProgressContext } from "@/lib/fixtures/services/gamification";
import { listMyLearning } from "@/lib/fixtures/services/content";
import { listAssessments } from "@/lib/fixtures/services/assessment";
import { getDemoActivity, type DemoActivity } from "@/lib/fixtures/store/activity";
import { subscribeDemoStorage } from "@/lib/fixtures/store/storage";
import { formatRelativeLocalDate } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const ACTIVITY_CELL_KEYS = Array.from({ length: 84 }, (_, index) => `activity-${index}`);

function buildRealHeatmapCells(activity: DemoActivity[]): { dateKey: string; count: number }[] {
  const countsByDay = new Map<string, number>();
  for (const entry of activity) {
    const dayKey = new Date(entry.created_at).toISOString().slice(0, 10);
    countsByDay.set(dayKey, (countsByDay.get(dayKey) ?? 0) + 1);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return Array.from({ length: 84 }, (_, index) => {
    const daysAgo = 83 - index;
    const d = new Date(today);
    d.setDate(today.getDate() - daysAgo);
    const key = d.toISOString().slice(0, 10);
    return { dateKey: key, count: countsByDay.get(key) ?? 0 };
  });
}

export function ActivityHeatmap({
  baseDate = new Date().toISOString(),
  compact = false,
}: {
  baseDate?: string;
  compact?: boolean;
}) {
  const [activity, setActivity] = React.useState<DemoActivity[]>(() => getDemoActivity());
  React.useEffect(() => subscribeDemoStorage(() => setActivity(getDemoActivity())), []);

  const cells = React.useMemo(() => buildRealHeatmapCells(activity), [activity]);

  const grid = (
    <div
      className="grid grid-flow-col grid-rows-7 justify-start gap-0.5 sm:gap-1.5"
      role="img"
      aria-label="Recorded learning activity over the last twelve weeks"
    >
      {cells.map((cell, index) => {
        const level =
          cell.count === 0 ? 0 : cell.count === 1 ? 1 : cell.count === 2 ? 2 : cell.count <= 4 ? 3 : 4;
        return (
          <span
            key={ACTIVITY_CELL_KEYS[index]}
            title={`${formatRelativeLocalDate(baseDate, cells.length - 1 - index)}: ${cell.count} recorded ${cell.count === 1 ? "activity" : "activities"}`}
            className={cn(
              "size-3 rounded-[3px] border border-transparent",
              level === 0
                ? "bg-muted"
                : level === 1
                  ? "bg-primary/25"
                  : level === 2
                    ? "bg-primary/50"
                    : level === 3
                      ? "bg-primary/75"
                      : "bg-primary",
            )}
          />
        );
      })}
    </div>
  );

  if (compact) {
    return (
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 space-y-0 pb-3">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">
              Daily activity
            </p>
            <CardTitle className="mt-1 text-lg">Twelve-week activity record</CardTitle>
          </div>
          <CalendarDays className="size-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>{grid}</CardContent>
      </Card>
    );
  }

  return (
    <div>
      {grid}
      <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
        <span>12 weeks ago</span>
        <span className="flex items-center gap-1">
          Less <span className="size-2.5 rounded-[3px] bg-muted" />
          <span className="size-2.5 rounded-[3px] bg-primary/25" />
          <span className="size-2.5 rounded-[3px] bg-primary/50" />
          <span className="size-2.5 rounded-[3px] bg-primary" /> More
        </span>
      </div>
    </div>
  );
}

function DailyFocus({ todayCount }: { todayCount: number }) {
  const goal = 3;
  const progress = Math.min(100, Math.round((todayCount / goal) * 100));
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold">Today&apos;s activity</p>
        <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
          {todayCount} / {goal} tasks
        </span>
      </div>
      <Progress
        value={progress}
        className="h-2 bg-muted"
        indicatorClassName="bg-primary"
        aria-label={`${todayCount} of ${goal} daily activities`}
      />
      <p className="text-xs leading-5 text-muted-foreground">
        {todayCount >= goal
          ? "Daily practice target reached."
          : todayCount === 0
            ? "Complete a lesson, lab, or assessment to log today's activity."
            : `${goal - todayCount} more ${goal - todayCount === 1 ? "activity" : "activities"} to reach today's target.`}
      </p>
      <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
        <Flame className="size-3.5" aria-hidden="true" />
        {todayCount} recorded today
      </div>
    </div>
  );
}

export function ProgressPulse({ userId }: { userId: string }) {
  const [activity, setActivity] = React.useState<DemoActivity[]>(() => getDemoActivity());
  React.useEffect(() => subscribeDemoStorage(() => setActivity(getDemoActivity())), []);

  const query = useQuery({
    queryKey: ["progress-context", userId],
    queryFn: () => getProgressContext(userId),
    enabled: Boolean(userId),
  });

  const learningQuery = useQuery({
    queryKey: ["my-learning", userId],
    queryFn: () => listMyLearning(userId),
    enabled: Boolean(userId),
  });

  const assessmentsQuery = useQuery({
    queryKey: ["assessments"],
    queryFn: () => listAssessments(),
    enabled: Boolean(userId),
  });

  if (query.isLoading) {
    return (
      <div className="mt-7 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]" aria-busy="true" aria-label="Loading progress pulse">
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <Card className="mt-7 border-border bg-card p-5 text-sm text-muted-foreground" role="alert">
        Your progress snapshot is temporarily unavailable. Continue learning and refresh to try again.
      </Card>
    );
  }

  const { streak, rank } = query.data;
  const now = new Date();
  const toLocalDateKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const todayKey = toLocalDateKey(now);
  const todayCount = activity.filter(
    (entry) => toLocalDateKey(new Date(entry.created_at)) === todayKey,
  ).length;

  const activeCourse = learningQuery.data?.find((item) => item.enrollment.status !== "completed");
  const firstAssessment = assessmentsQuery.data?.[0];

  const nextSteps = [
    activeCourse
      ? {
          label: `Continue: ${activeCourse.course.title}`,
          href: `/courses/${activeCourse.course.id}/learn`,
        }
      : {
          label: "Enroll in a course from the catalog",
          href: "/courses",
        },
    firstAssessment
      ? {
          label: `Attempt assessment: ${firstAssessment.title}`,
          href: `/assessments/${firstAssessment.id}`,
        }
      : {
          label: "Explore skill assessments",
          href: "/assessments",
        },
    {
      label: "Practice in an isolated sandbox lab",
      href: "/labs",
    },
  ];

  return (
    <section className="mt-7 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]" aria-label="Learning momentum">
      <Card className="min-w-0 overflow-hidden">
        <CardHeader className="flex-row items-start justify-between gap-3 space-y-0 pb-4">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">
              Learning record
            </p>
            <CardTitle className="mt-2 text-xl">Recorded practice history</CardTitle>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground">
            <Flame className="size-3.5" />
            {streak.current_streak_days} day streak
          </div>
        </CardHeader>
        <CardContent>
          <ActivityHeatmap baseDate={query.data.computed_at} />
          <div className="mt-5 grid grid-cols-2 gap-3 pt-4 sm:grid-cols-3">
            <div>
              <p className="font-display text-xl font-semibold">{streak.longest_streak_days}</p>
              <p className="text-xs text-muted-foreground">Longest streak</p>
            </div>
            <div>
              <p className="font-display text-xl font-semibold">{streak.freeze_tokens_available}</p>
              <p className="text-xs text-muted-foreground">Streak freezes</p>
            </div>
            <div className="hidden sm:block">
              <p className="font-display text-xl font-semibold">
                {streak.momentum_multiplier.toFixed(1)}x
              </p>
              <p className="text-xs text-muted-foreground">Momentum multiplier</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader className="pb-4">
          <p className="text-xs font-semibold text-muted-foreground">
            Next actions
          </p>
          <CardTitle className="mt-2 text-xl">Recommended focus</CardTitle>
        </CardHeader>
        <CardContent>
          <DailyFocus todayCount={todayCount} />
          <div className="mt-6 pt-3">
            <div className="mb-3 flex items-center justify-between">
              <p className="flex items-center gap-2 text-xs font-semibold">
                <Target className="size-4 text-foreground" /> Action queue
              </p>
              <span className="text-xs text-muted-foreground">{rank.rank_name}</span>
            </div>
            <ul className="grid gap-2.5">
              {nextSteps.map((step, index) => (
                <li key={step.label} className="min-w-0">
                  <Link
                    href={step.href}
                    className="flex min-h-11 items-center gap-2.5 rounded-lg p-1.5 text-sm transition-colors hover:bg-surface-2"
                  >
                    <span className="grid size-5 shrink-0 place-items-center rounded-full border border-border text-xs font-semibold text-muted-foreground">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
                      {step.label}
                    </span>
                    <CheckCircle2 className="size-4 shrink-0 text-border-strong" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
