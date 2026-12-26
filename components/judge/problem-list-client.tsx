"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Check, Search } from "lucide-react";

import type { Problem, ProblemDifficulty } from "@/lib/contracts/judge";
import { listProblems, listSolvedProblemIds } from "@/lib/data/judge-facade";
import { getProgressContext } from "@/lib/fixtures/services/gamification";
import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonProblemRows } from "@/components/shared/skeletons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";

type StatusFilter = "all" | "solved" | "unsolved";
type SortKey = "default" | "title" | "difficulty" | "acceptance" | "time";

const DIFFICULTY_ORDER: Record<ProblemDifficulty, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
};

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "default", label: "Default order" },
  { value: "title", label: "Title" },
  { value: "difficulty", label: "Difficulty" },
  { value: "acceptance", label: "Acceptance rate" },
  { value: "time", label: "Estimated time" },
];

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All problems" },
  { value: "unsolved", label: "To do" },
  { value: "solved", label: "Solved" },
];

const DIFFICULTY_OPTIONS: { value: ProblemDifficulty | "all"; label: string }[] = [
  { value: "all", label: "All difficulties" },
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

const NUMBER_FORMATTER = new Intl.NumberFormat("en-US");

function formatNumber(value: number) {
  return NUMBER_FORMATTER.format(value);
}

function ProblemRow({ problem, solved }: { problem: Problem; solved: boolean }) {
  return (
    <li>
      <Link
        href={`/judge/${problem.id}`}
        className="flex flex-col gap-1 px-5 py-4 hover:bg-surface-2 focus-visible:-outline-offset-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
      >
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold text-foreground">{problem.title}</h2>
          <p className="text-xs text-muted-foreground">{problem.topics.join(", ")}</p>
        </div>
        <p className="flex shrink-0 flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
          {solved ? (
            <span className="flex items-center gap-1 font-semibold text-foreground">
              <Check className="size-3.5" /> Solved
            </span>
          ) : null}
          <span className="capitalize text-foreground">{problem.difficulty}</span>
          {problem.success_rate_pct > 0 ? <span>{problem.success_rate_pct}% accepted</span> : null}
          <span>{problem.estimated_minutes} min</span>
        </p>
      </Link>
    </li>
  );
}

export function ProblemListClient() {
  const { user } = useSession();
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState<StatusFilter>("all");
  const [tag, setTag] = React.useState("all");
  const [difficulty, setDifficulty] = React.useState<ProblemDifficulty | "all">("all");
  const [sort, setSort] = React.useState<SortKey>("default");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["judge-problems"],
    queryFn: listProblems,
  });
  const solvedQuery = useQuery({
    queryKey: ["solved-problems", user?.id ?? "anonymous"],
    queryFn: () => listSolvedProblemIds(user?.id ?? ""),
    enabled: Boolean(user),
  });
  const progressQuery = useQuery({
    queryKey: ["progress-context", user?.id ?? "anonymous"],
    queryFn: () => getProgressContext(user?.id ?? ""),
    enabled: Boolean(user),
  });

  const solvedIds = React.useMemo(() => solvedQuery.data ?? [], [solvedQuery.data]);
  const solvedIdSet = React.useMemo(() => new Set(solvedIds), [solvedIds]);
  
  const tags = React.useMemo(
    () => [...new Set((data ?? []).flatMap((problem) => problem.topics))].sort(),
    [data],
  );
  const filtered = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    const result = (data ?? []).filter((problem) => {
      const matchesSearch = !query || [problem.title, problem.slug, problem.statement, ...problem.topics].join(" ").toLowerCase().includes(query);
      const matchesDifficulty = difficulty === "all" || problem.difficulty === difficulty;
      const matchesStatus = status === "all" || (status === "solved" ? solvedIdSet.has(problem.id) : !solvedIdSet.has(problem.id));
      const matchesTag = tag === "all" || problem.topics.includes(tag);

      return matchesSearch && matchesDifficulty && matchesStatus && matchesTag;
    });

    return [...result].sort((a, b) => {
      switch (sort) {
        case "title": return a.title.localeCompare(b.title);
        case "difficulty": return DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty];
        case "acceptance": return b.success_rate_pct - a.success_rate_pct;
        case "time": return a.estimated_minutes - b.estimated_minutes;
        default: return 0;
      }
    });
  }, [data, difficulty, search, solvedIdSet, sort, status, tag]);

  const resetFilters = () => {
    setSearch("");
    setStatus("all");
    setTag("all");
    setDifficulty("all");
    setSort("default");
  };

  const problemsLoading = isLoading || solvedQuery.isLoading;
  const solvedCount = solvedIds.length;
  const totalXp = progressQuery.data
    ? progressQuery.data.rank.completion_xp + progressQuery.data.rank.mastery_xp
    : 0;
  const streak = progressQuery.data?.streak.current_streak_days ?? 0;
  const nextProblem = data?.find((problem) => !solvedIdSet.has(problem.id));

  return (
    <PageContainer className="pb-16">
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-h1 text-foreground">Practice problems</h1>
          <p className="mt-2 text-muted-foreground">
            {user ? `${solvedCount} solved · ${streak} day streak · ${formatNumber(totalXp)} XP` : "Write code, run it, get a verdict."}
          </p>
        </div>
        {nextProblem && !problemsLoading ? (
          <Button asChild>
            <Link href={`/judge/${nextProblem.id}`}>
              Solve next problem
            </Link>
          </Button>
        ) : null}
      </header>

      <div className="flex flex-col gap-3 lg:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search problems"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search problems or topics…"
            className="pl-9"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:flex">
          {[
            { label: "Difficulty", value: difficulty, set: (v: string) => setDifficulty(v as ProblemDifficulty | "all"), options: DIFFICULTY_OPTIONS },
            { label: "Status", value: status, set: (v: string) => setStatus(v as StatusFilter), options: STATUS_OPTIONS },
            { label: "Topic", value: tag, set: setTag, options: [{ value: "all", label: "All topics" }, ...tags.map((t) => ({ value: t, label: t }))] },
            { label: "Sort by", value: sort, set: (v: string) => setSort(v as SortKey), options: SORT_OPTIONS },
          ].map((filter) => (
            <Select key={filter.label} value={filter.value} onValueChange={filter.set}>
              <SelectTrigger aria-label={filter.label} className="lg:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {filter.options.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {problemsLoading ? (
          <SkeletonProblemRows count={6} />
        ) : isError ? (
          <ErrorState
            title="Judge unavailable"
            message={error instanceof Error ? error.message : "Could not load the problems."}
            onRetry={() => refetch()}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No problems found"
            description="Try another search or filter."
            primaryAction={<Button onClick={resetFilters}>Clear filters</Button>}
          />
        ) : (
          <Card className="overflow-hidden">
            <ul className="divide-y divide-border">
              {filtered.map((problem) => (
                <ProblemRow key={problem.id} problem={problem} solved={solvedIdSet.has(problem.id)} />
              ))}
            </ul>
          </Card>
        )}
      </div>
    </PageContainer>
  );
}
