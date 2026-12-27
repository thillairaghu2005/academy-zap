"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { m as motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FlaskConical,
  Search,
  ShieldCheck,
} from "lucide-react";

import {
  computePathProgress,
  listCategories,
  listLearningPaths,
} from "@/lib/data/learning-paths";
import { listMyLearning } from "@/lib/data/demo/content";
import { mockLabSessions } from "@/lib/mocks/labs";
import { mockAttempts } from "@/lib/mocks/assessment";
import { mockSubmissions } from "@/lib/mocks/judge";
import { subscribeDemoStorage } from "@/lib/demo/storage";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";
import { cn } from "@/lib/utils";

export function LearningPaths() {
  const reducedMotion = useReducedMotion() ?? false;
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
    <PageContainer className="pb-16 pt-6 sm:pt-8">
      {/* Header */}
      <section className="rounded-xl border border-border bg-card p-6 sm:p-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Structured Skill Progression
          </p>
          <h1 className="mt-2 font-display text-h1 text-foreground">
            Learning Paths
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Follow ordered technology pathways from foundational concepts to verified practitioner capability. Each path connects sequenced courses, hands-on sandbox labs, assessments, and a capstone deliverable.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-6 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <BookOpen className="size-4 text-foreground" />
              Sequenced courses &amp; prerequisites
            </span>
            <span className="flex items-center gap-2">
              <FlaskConical className="size-4 text-foreground" />
              Hands-on labs &amp; code challenges
            </span>
            <span className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-foreground" />
              Verified completion &amp; credentials
            </span>
          </div>
        </div>
      </section>

      {/* Filter and Search Bar */}
      <div className="mt-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={cn(
              "whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
              selectedCategory === "all"
                ? "border-foreground bg-foreground text-background font-semibold"
                : "border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground",
            )}
          >
            All Pathways ({paths.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.name)}
              className={cn(
                "whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                selectedCategory === cat.name
                  ? "border-foreground bg-foreground text-background font-semibold"
                  : "border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground",
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery("")}
            clearLabel="Clear learning path search"
            placeholder="Search paths, roles, or skills…"
            aria-label="Search learning paths"
            className="h-9 rounded-lg bg-card pl-9 text-xs"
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
                size="sm"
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
          {filteredPaths.map((path, idx) => {
            const snap = progressByPathId.get(path.id);
            const allMilestones = path.stages.flatMap((s) => s.milestones);
            const courseCount = allMilestones.filter((m) => m.kind === "course").length;
            const practicalCount = allMilestones.filter(
              (m) => m.kind === "lab" || m.kind === "challenge",
            ).length;
            const assessmentCount = allMilestones.filter((m) => m.kind === "assessment").length;

            return (
              <motion.div
                key={path.id}
                initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                transition={reducedMotion ? undefined : { duration: 0.3, delay: idx * 0.04 }}
              >
                <Card className="group flex h-full flex-col overflow-hidden border border-border bg-card transition-all duration-200 hover:border-border-strong hover:shadow-md">
                  <div className="flex items-center justify-between bg-surface-2 px-5 py-3">
                    <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {path.role}
                    </span>
                    <Badge
                      variant="outline"
                      className="border-border bg-card px-2 py-0 text-[10px] font-medium uppercase text-foreground"
                    >
                      {path.difficulty}
                    </Badge>
                  </div>

                  <CardHeader className="p-5 pb-3">
                    <CardTitle className="font-display text-lg font-semibold leading-snug tracking-tight text-foreground">
                      {path.title}
                    </CardTitle>
                    <CardDescription className="mt-1.5 line-clamp-3 text-xs leading-relaxed">
                      {path.summary}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="flex flex-1 flex-col justify-end p-5 pt-0">
                    <div className="my-3 grid grid-cols-3 gap-2 py-2 text-[11px] text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <Clock className="size-3.5 text-foreground" />
                        <span>{path.estimatedHours}h total</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <BookOpen className="size-3.5 text-foreground" />
                        <span>{courseCount} courses</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <FlaskConical className="size-3.5 text-foreground" />
                        <span>{practicalCount + assessmentCount} checks</span>
                      </div>
                    </div>

                    <div className="mb-4 flex flex-wrap gap-1.5">
                      {path.skills.slice(0, 4).map((skill) => (
                        <span
                          key={skill}
                          className="rounded border border-border bg-surface-1 px-2 py-0.5 text-[11px] text-muted-foreground"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>

                    <div className="mb-4 flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs">
                      <Award className="size-4 shrink-0 text-foreground" />
                      <span className="truncate text-[11px] font-medium text-foreground">
                        {path.credentialTitle}
                      </span>
                    </div>

                    {user && snap && snap.status !== "not-started" ? (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1 font-medium text-foreground">
                            {snap.status === "completed" ? (
                              <>
                                <CheckCircle2 className="size-3.5" /> Completed
                              </>
                            ) : (
                              "Pathway progress"
                            )}
                          </span>
                          <span className="font-semibold tabular-nums text-foreground">
                            {snap.completedCount}/{snap.totalCount} ({snap.progressPct}%)
                          </span>
                        </div>
                        <Progress
                          value={snap.progressPct}
                          className="h-1.5 bg-secondary"
                          indicatorClassName="bg-primary"
                        />
                        <Button className="mt-1 h-9 w-full text-xs font-semibold" asChild>
                          <Link href={`/learning-paths/${path.id}`}>
                            {snap.status === "completed" ? "Review Pathway" : "Continue Pathway"}
                            <ArrowRight className="size-3.5" />
                          </Link>
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        className="h-9 w-full justify-between text-xs font-semibold"
                        asChild
                      >
                        <Link href={`/learning-paths/${path.id}`}>
                          <span>View Pathway Curriculum</span>
                          <ArrowRight className="size-3.5" />
                        </Link>
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
