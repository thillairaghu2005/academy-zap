"use client";

import * as React from "react";
import { Activity, BarChart3, FlaskConical, LoaderCircle, Play, Trophy, TrendingUp } from "lucide-react";

import { getAnalyticsSummary } from "@/lib/demo/analytics";
import { ActivityHeatmap } from "@/components/dashboard/progress-pulse";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageContainer } from "@/components/shared/page-container";

export function AnalyticsClient() {
  const [summary, setSummary] = React.useState<ReturnType<typeof getAnalyticsSummary> | null>(null);
  React.useEffect(() => {
    React.startTransition(() => setSummary(getAnalyticsSummary()));
  }, []);

  const stats = summary
    ? [
        { label: "Recorded events", value: summary.total, icon: TrendingUp },
        { label: "Lessons completed", value: summary.completedLessons, icon: Activity },
        { label: "Judge submissions", value: summary.judgeSubmissions, icon: BarChart3 },
        { label: "Lab sessions started", value: summary.labStarts, icon: FlaskConical },
      ]
    : [];

  const funnel = summary
    ? [
        { label: "Unique pages visited", count: summary.pages, icon: Play },
        { label: "Lab sessions", count: summary.labStarts, icon: FlaskConical },
        { label: "Assessments", count: summary.assessmentSubmissions, icon: Activity },
        { label: "Lessons completed", count: summary.completedLessons, icon: Trophy },
        { label: "Judge submissions", count: summary.judgeSubmissions, icon: BarChart3 },
      ]
    : [];
  const funnelMax = Math.max(1, ...funnel.map((f) => f.count));

  if (!summary) {
    return (
      <PageContainer className="pt-8 sm:pt-10">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Admin analytics</p>
        <h1 className="mt-2 font-display text-h1">Learning signal</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Activity events recorded across your current browser session.</p>
        <div className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" /> Loading analytics…
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="pt-8 sm:pt-10">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Admin analytics</p>
        <h1 className="mt-2 font-display text-h1">Learning signal</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Activity events recorded across courses, labs, assessments, and the coding judge.</p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <Icon className="size-4 text-foreground" aria-hidden="true" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Session</span>
                </div>
                <p className="mt-5 font-display text-2xl font-semibold tabular-nums">{stat.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{stat.label}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <ActivityHeatmap compact />

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Progression funnel</CardTitle>
            <p className="text-xs text-muted-foreground">Observed activity counts from navigation to verified submissions.</p>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {funnel.map((stage, index) => {
              const pct = Math.round((stage.count / funnelMax) * 100);
              return (
                <div key={stage.label}>
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-xs">
                    <span className="flex items-center gap-1.5 font-medium">
                      <stage.icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      {stage.label}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {stage.count.toLocaleString()}
                      {index > 0 ? (
                        <span className="ml-2 text-[10px] text-muted-foreground/70">
                          {Math.round((stage.count / Math.max(1, funnel[index - 1]?.count ?? 1)) * 100)}%
                        </span>
                      ) : null}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${pct}%`, opacity: 1 - index * 0.14 }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}