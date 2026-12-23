"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Layers } from "lucide-react";

import { listMyLearning } from "@/lib/fixtures/services/content";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/shared/empty-state";

export function ProfileSkillsMatrix() {
  const { user } = useSession();
  const userId = user?.id ?? "";

  const learningQuery = useQuery({
    queryKey: ["my-learning", userId],
    queryFn: () => listMyLearning(userId),
    enabled: Boolean(userId),
  });

  const domains = React.useMemo(() => {
    const items = learningQuery.data ?? [];
    const byCategory = new Map<
      string,
      { totalPct: number; count: number; completedCount: number; titles: string[] }
    >();

    for (const item of items) {
      const cat = item.course.category;
      const entry = byCategory.get(cat) ?? {
        totalPct: 0,
        count: 0,
        completedCount: 0,
        titles: [],
      };
      entry.totalPct += item.enrollment.progress_pct;
      entry.count += 1;
      if (item.enrollment.status === "completed") entry.completedCount += 1;
      entry.titles.push(item.course.title);
      byCategory.set(cat, entry);
    }

    return [...byCategory.entries()].map(([domain, stats]) => {
      const pct = Math.round(stats.totalPct / stats.count);
      const level =
        pct >= 80 && stats.completedCount > 0
          ? "Practitioner"
          : pct >= 40
            ? "Developing"
            : "Foundational";
      return {
        domain,
        level,
        percentage: pct,
        courseCount: stats.count,
        completedCount: stats.completedCount,
        courses: stats.titles,
      };
    });
  }, [learningQuery.data]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="space-y-1">
          <h3 className="font-display text-base font-semibold text-foreground">
            Skill Competency Matrix
          </h3>
          <p className="text-xs text-muted-foreground">
            Derived directly from your enrolled and completed courses across technology domains.
          </p>
        </div>
      </div>

      {domains.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No skill domain activity yet"
          description="Enroll in courses or a learning path to measure your domain progression here."
          primaryAction={
            <Button size="sm" asChild>
              <Link href="/learning-paths">Explore learning paths</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {domains.map((domain) => (
            <Card key={domain.domain} className="space-y-3 border border-border bg-card p-5">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h4 className="font-display text-sm font-semibold text-foreground">
                    {domain.domain}
                  </h4>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {domain.completedCount} of {domain.courseCount} enrolled{" "}
                    {domain.courseCount === 1 ? "course" : "courses"} completed
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <Badge
                    variant="outline"
                    className="border-border bg-secondary text-[10px] uppercase text-foreground"
                  >
                    {domain.level}
                  </Badge>
                  <span className="text-xs font-semibold tabular-nums text-foreground">
                    {domain.percentage}%
                  </span>
                </div>
              </div>

              <Progress
                value={domain.percentage}
                className="h-2 bg-surface-1"
                indicatorClassName="bg-primary"
              />

              <div className="flex flex-wrap gap-1.5 pt-1">
                {domain.courses.map((title) => (
                  <span
                    key={title}
                    className="rounded border border-border bg-surface-1 px-2 py-0.5 text-[11px] text-muted-foreground"
                  >
                    {title}
                  </span>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
