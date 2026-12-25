"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Search } from "lucide-react";

import {
  computePathProgress,
  listCategories,
  listLearningPaths,
} from "@/lib/data/learning-paths";
import { listMyLearning } from "@/lib/fixtures/services/content";
import { mockLabSessions } from "@/lib/fixtures/seed/labs";
import { mockAttempts } from "@/lib/fixtures/seed/assessment";
import { mockSubmissions } from "@/lib/fixtures/seed/judge";
import { subscribeDemoStorage } from "@/lib/fixtures/store/storage";
import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";

export function LearningPaths() {
  const { user } = useSession();
  const userId = user?.id ?? "";

  const [selectedCategory, setSelectedCategory] = React.useState("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [storageTick, setStorageTick] = React.useState(0);

  React.useEffect(() => {
    return subscribeDemoStorage(() => setStorageTick((t) => t + 1));
  }, []);

  const learningQuery = useQuery({
    queryKey: ["my-learning", userId],
    queryFn: () => listMyLearning(userId),
    enabled: Boolean(userId),
  });

  const paths = React.useMemo(() => {
    void storageTick;
    return listLearningPaths(false);
  }, [storageTick]);

  const categories = React.useMemo(() => {
    void storageTick;
    const active = listCategories().filter((c) => c.active);
    const usedNames = new Set(paths.map((p) => p.category));
    return active.filter((c) => usedNames.has(c.name));
  }, [paths, storageTick]);

  const progressByPathId = React.useMemo(() => {
    void storageTick;
    const enrollments = (learningQuery.data ?? []).map((item) => item.enrollment);
    const labs = [...mockLabSessions.values()].filter((s) => !userId || s.user_id === userId);
    const attempts = [...mockAttempts.values()].filter((a) => !userId || a.user_id === userId);
    const solvedProblems = new Set(
      [...mockSubmissions.values()]
        .filter((s) => (!userId || s.user_id === userId) && s.verdict === "accepted")
        .map((s) => s.problem_id),
    );

    const map = new Map<string, ReturnType<typeof computePathProgress>>();
    for (const p of paths) {
      map.set(
        p.id,
        computePathProgress(p, userId, enrollments, labs, attempts, solvedProblems),
      );
    }
    return map;
  }, [learningQuery.data, paths, storageTick, userId]);

  const filteredPaths = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return paths.filter((p) => {
      if (selectedCategory !== "all" && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.skills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [paths, searchQuery, selectedCategory]);

  return (
    <PageContainer className="pb-16">
      <h1 className="font-display text-h1 text-foreground">Learning Paths</h1>
      <p className="mt-2 text-muted-foreground">Courses, labs and assessments, in order.</p>

      {/* Filter and Search Bar */}
      <div className="mt-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
          {[{ name: "all", label: `All (${paths.length})` }, ...categories.map((c) => ({ name: c.name, label: c.name }))].map(
            (cat) => (
              <Button
                key={cat.name}
                variant={selectedCategory === cat.name ? "default" : "outline"}
                aria-pressed={selectedCategory === cat.name}
                onClick={() => setSelectedCategory(cat.name)}
              >
                {cat.label}
              </Button>
            ),
          )}
        </div>

        <div className="relative w-full md:w-96">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search paths, roles, or skills…"
            aria-label="Search learning paths"
            className="pl-9"
          />
        </div>
      </div>

      {/* Paths Grid */}
      {filteredPaths.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={Search}
            title="No learning paths match"
            description="Adjust your domain filter or search keyword to view available pathways."
            primaryAction={
              <Button
                variant="outline"
                onClick={() => {
                  setSelectedCategory("all");
                  setSearchQuery("");
                }}
              >
                Reset filters
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredPaths.map((path) => {
            const snap = progressByPathId.get(path.id);
            const milestones = path.stages.flatMap((s) => s.milestones);
            const courseCount = milestones.filter((m) => m.kind === "course").length;
            const started = Boolean(user && snap && snap.status !== "not-started");

            return (
              <Card key={path.id} className="flex h-full flex-col gap-3 p-5">
                <p className="text-xs text-muted-foreground">{path.role}</p>
                <h2 className="font-display text-h3 text-foreground">{path.title}</h2>
                <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{path.summary}</p>
                <p className="mt-auto text-xs capitalize text-muted-foreground">
                  {path.difficulty} · {path.estimatedHours} hours · {courseCount} courses ·{" "}
                  {milestones.length - courseCount} practicals
                </p>

                {started && snap ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 font-medium">
                        {snap.status === "completed" ? (
                          <>
                            <CheckCircle2 className="size-3.5" /> Completed
                          </>
                        ) : (
                          "Progress"
                        )}
                      </span>
                      <span className="tabular-nums">
                        {snap.completedCount}/{snap.totalCount} ({snap.progressPct}%)
                      </span>
                    </div>
                    <Progress value={snap.progressPct} className="h-1.5 bg-secondary" indicatorClassName="bg-primary" />
                  </div>
                ) : null}

                <Button variant={started ? "default" : "outline"} className="w-full" asChild>
                  <Link href={`/learning-paths/${path.id}`}>
                    {!started ? "View path" : snap?.status === "completed" ? "Review path" : "Continue path"}
                  </Link>
                </Button>
              </Card>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
