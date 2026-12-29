"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { toast } from "sonner";

import type { PendingReview } from "@/lib/contracts/assessment";
import { gradeReview, listPendingReviews } from "@/lib/fixtures/services/assessment";
import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageContainer } from "@/components/shared/page-container";
import { ErrorState } from "@/components/shared/error-state";
import { SkeletonLines } from "@/components/shared/skeletons";
import { formatSupportDateTime } from "@/lib/format";

export function ReviewQueueClient() {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["assessment-reviews"],
    queryFn: listPendingReviews,
    enabled: Boolean(user),
  });
  const grade = useMutation({
    mutationFn: ({ item, correct }: { item: PendingReview; correct: boolean }) =>
      gradeReview(item.attempt_id, item.question_id, correct),
    onSuccess: () => toast.success("Graded."),
    onError: (error) => toast.error(error instanceof Error ? error.message : "Please try again."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["assessment-reviews"] }),
  });

  return (
    <PageContainer narrow>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-h1">Grading queue</h1>
        <Button asChild variant="outline">
          <Link href="/admin/assessments">Assessments</Link>
        </Button>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Short answers that matched no accepted answer, and code the judge could not run. A grade is final.
      </p>

      <div className="mt-6 flex flex-col gap-4">
        {query.isLoading ? <SkeletonLines count={4} /> : null}
        {query.isError ? (
          <ErrorState
            title="Queue unavailable"
            message={query.error instanceof Error ? query.error.message : "Please try again."}
            onRetry={() => query.refetch()}
          />
        ) : null}
        {query.data?.length === 0 ? <p className="text-sm">Nothing is waiting.</p> : null}
        {query.data?.map((item) => (
          <Card key={`${item.attempt_id}:${item.question_id}`} className="flex flex-col gap-3 p-5">
            <p className="text-small text-muted-foreground">
              {item.assessment_title} · {item.learner_name} · {formatSupportDateTime(item.submitted_at)}
            </p>
            <p className="whitespace-pre-wrap text-sm font-medium">{item.prompt}</p>
            <pre className="overflow-x-auto whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-small">
              {item.answer}
            </pre>
            {item.accepted_answers.length ? (
              <p className="text-small text-muted-foreground">
                Accepted: {item.accepted_answers.join(", ")}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-3">
              <Button disabled={grade.isPending} onClick={() => grade.mutate({ item, correct: true })}>
                Mark correct
              </Button>
              <Button
                variant="outline"
                disabled={grade.isPending}
                onClick={() => grade.mutate({ item, correct: false })}
              >
                Mark incorrect
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </PageContainer>
  );
}
