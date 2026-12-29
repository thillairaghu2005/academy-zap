"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { CheckCircle2, Clock, XCircle } from "lucide-react";

import { getAttemptResult } from "@/lib/fixtures/services/assessment";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PageContainer } from "@/components/shared/page-container";
import { ErrorState } from "@/components/shared/error-state";
import { isUnpaid, LockedState } from "@/components/shared/locked-state";
import { SkeletonLines } from "@/components/shared/skeletons";

const PENDING_POLL_MS = 5000;

export function AttemptResultClient({ attemptId }: { attemptId: string }) {
  const query = useQuery({
    queryKey: ["attempt-result", attemptId],
    queryFn: () => getAttemptResult(attemptId),
    refetchInterval: (q) => (q.state.data?.status === "pending" ? PENDING_POLL_MS : false),
  });
  const result = query.data;

  if (query.isLoading) {
    return (
      <PageContainer narrow>
        <SkeletonLines count={6} />
      </PageContainer>
    );
  }
  if (isUnpaid(query.error)) {
    return <PageContainer narrow><LockedState /></PageContainer>;
  }
  if (!result) {
    return (
      <PageContainer narrow>
        <ErrorState
          title="Result unavailable"
          message={query.error instanceof Error ? query.error.message : "Please try again."}
          onRetry={() => query.refetch()}
        />
      </PageContainer>
    );
  }

  const pending = result.status === "pending";
  const expired = result.status === "expired";
  const left = Math.max(0, result.attempts_allowed - result.attempts_used);
  const weakest = [...result.domains]
    .filter((d) => d.pending === 0 && d.score < d.total)
    .sort((a, b) => a.score / a.total - b.score / b.total)[0];
  const heading = pending
    ? "Grading in progress"
    : expired
      ? "Time ran out"
      : result.passed
        ? "Assessment passed"
        : "Not passed this time";

  return (
    <PageContainer narrow>
      <p className="text-small text-muted-foreground">{result.title}</p>
      <h1 className="mt-1 font-display text-h1" aria-live="polite">{heading}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {pending
          ? `${result.score} of ${result.total_score} points so far. Pass or fail shows once every answer is graded.`
          : `${result.score} of ${result.total_score} points. Passing is ${result.passing_percent}%.`}
      </p>

      {result.domains.length > 0 ? (
        <Card className="mt-6 flex flex-col gap-4 p-5">
          <h2 className="font-display text-h3">Score by domain</h2>
          {result.domains.map((d) => (
            <div key={d.domain} className="flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <span>{d.domain}</span>
                <span className="tabular-nums text-muted-foreground">
                  {d.score}/{d.total}
                  {d.pending ? `, ${d.pending} waiting` : ""}
                </span>
              </div>
              <Progress value={(d.score / d.total) * 100} aria-label={`${d.domain} score`} />
            </div>
          ))}
          {weakest ? (
            <p className="text-small text-muted-foreground">Study next: {weakest.domain}.</p>
          ) : null}
        </Card>
      ) : null}

      <h2 className="mt-8 font-display text-h2">Your answers</h2>
      <ol className="mt-3 flex flex-col gap-3">
        {result.questions.map((q, i) => {
          const [Icon, label] =
            q.correct === null
              ? [Clock, "Waiting for grading"]
              : q.correct
                ? [CheckCircle2, "Correct"]
                : [XCircle, "Incorrect"];
          return (
            <li key={q.question_id}>
              <Card className="flex flex-col gap-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-small font-medium">
                    <Icon className="size-4" />
                    {label}
                  </span>
                  <span className="flex items-center gap-2">
                    {q.domain ? <Badge variant="outline">{q.domain}</Badge> : null}
                    <span className="font-mono text-xs text-muted-foreground">
                      {q.score}/{q.points} pts
                    </span>
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-sm font-medium">{i + 1}. {q.prompt}</p>
                {q.your_answer ? (
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-small">
                    {q.your_answer}
                  </pre>
                ) : null}
                {q.verdict ? (
                  <p className="text-small text-muted-foreground">
                    Judge: {q.verdict.replaceAll("_", " ")}, {q.tests_passed}/{q.tests_total} tests passed.
                  </p>
                ) : null}
                {q.explanation ? (
                  <p className="text-sm leading-relaxed text-muted-foreground">{q.explanation}</p>
                ) : null}
              </Card>
            </li>
          );
        })}
      </ol>

      <p className="mt-6 text-sm text-muted-foreground">
        Attempts used: {result.attempts_used} of {result.attempts_allowed}.{" "}
        {left ? `You can retake it ${left} more ${left === 1 ? "time" : "times"}.` : "No retakes left."}
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        {left ? (
          <Button asChild>
            <Link href={`/assessments/${result.assessment_id}`}>Retake</Link>
          </Button>
        ) : null}
        <Button asChild variant="outline">
          <Link href="/assessments">Back to assessments</Link>
        </Button>
      </div>
    </PageContainer>
  );
}
