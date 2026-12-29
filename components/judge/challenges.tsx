"use client";

import { useQuery } from "@tanstack/react-query";
import { m as motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { ArrowRight, CodeXml, Play, CheckCircle2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/shared/page-container";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/components/providers/session-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { SkeletonLines } from "@/components/shared/skeletons";
import { apiErrorMessage } from "@/lib/api/client";
import { listProblems, listSolvedProblemIds } from "@/lib/data/judge-facade";

export function Challenges() {
  const reducedMotion = useReducedMotion() ?? false;
  const { user } = useSession();
  // A challenge is a published judge problem, solved in the judge.
  const problems = useQuery({ queryKey: ["judge-problems"], queryFn: listProblems });
  const solved = useQuery({
    queryKey: ["judge-solved", user?.id],
    queryFn: () => listSolvedProblemIds(user!.id),
    enabled: Boolean(user),
  });
  const solvedIds = new Set(solved.data);
  const first = problems.data?.find((p) => !solvedIds.has(p.id)) ?? problems.data?.[0];

  return (
    <PageContainer>
      <div className="mx-auto mb-10 flex max-w-2xl flex-col items-center gap-4 text-center">
        <h1 className="font-display text-h1 text-foreground">
          Hands-on Coding &amp; Architecture Arena
        </h1>
        <p className="text-muted-foreground">
          Solve real problems, graded by the judge.
        </p>
        {first ? (
          <Button asChild>
            <Link href={`/challenges/${first.id}`}>
              <Play className="size-4" />
              Launch Arena Challenge
            </Link>
          </Button>
        ) : null}
      </div>

      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <h2 className="flex items-center gap-2 font-display text-h3">
          <CodeXml className="size-5 text-foreground" />
          Problem Set
        </h2>
          {problems.isError ? (
            <ErrorState message={apiErrorMessage(problems.error)} onRetry={() => problems.refetch()} />
          ) : !problems.data ? (
            <SkeletonLines count={5} />
          ) : problems.data.length === 0 ? (
            <EmptyState icon={CodeXml} title="No challenges yet" description="Published problems appear here." />
          ) : null}
          {problems.data?.map((problem, idx) => {
            const done = solvedIds.has(problem.id);
            return (
              <motion.div
                key={problem.id}
                initial={reducedMotion ? false : { opacity: 0, x: -20 }}
                animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
                transition={reducedMotion ? undefined : { duration: 0.3, delay: Math.min(idx, 8) * 0.05 }}
              >
                <Card className="transition-colors hover:border-border-strong">
                  <CardContent className="p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <Badge variant="outline" className="border-border bg-secondary capitalize text-foreground">
                          {problem.difficulty}
                        </Badge>
                        {problem.topics.map((topic) => (
                          <span key={topic} className="text-caption text-muted-foreground">
                            {topic}
                          </span>
                        ))}
                      </div>
                      <h3 className="mb-1 flex text-base font-semibold items-center gap-2">
                        {problem.title}
                        {done ? <CheckCircle2 className="size-4 text-foreground" aria-label="Solved" /> : null}
                      </h3>
                      <p className="line-clamp-2 text-sm text-muted-foreground">{problem.statement}</p>
                    </div>
                    <Button variant={done ? "outline" : "default"} size="sm" className="shrink-0 gap-2" asChild>
                      <Link href={`/challenges/${problem.id}`}>
                        {done ? "Review" : "Solve"}
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
      </div>
    </PageContainer>
  );
}
