"use client";

import { useQuery } from "@tanstack/react-query";
import { m as motion, useReducedMotion } from "framer-motion";
import { MessageSquare, Video, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageContainer } from "@/components/shared/page-container";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { SkeletonLines } from "@/components/shared/skeletons";
import { apiErrorMessage } from "@/lib/api/client";
import { listInterviews } from "@/lib/fixtures/services/practice";

export function Interviews() {
  const reducedMotion = useReducedMotion() ?? false;
  const query = useQuery({ queryKey: ["interviews"], queryFn: listInterviews });

  return (
    <PageContainer>
      <div className="mx-auto mb-10 max-w-2xl text-center">
        <h1 className="font-display text-h1">
          Mock Interviews
        </h1>
        <p className="mt-3 text-muted-foreground">
          Rehearse with real questions, alone or with a friend.
        </p>
      </div>

      {query.isError ? (
        <ErrorState message={apiErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data ? (
        <SkeletonLines count={5} />
      ) : query.data.length === 0 ? (
        <EmptyState icon={MessageSquare} title="No practice sets yet" description="Check back soon." />
      ) : null}
      <div className="grid items-start gap-6 md:grid-cols-2 lg:grid-cols-3">
        {query.data?.map((interview, idx) => (
          <motion.div
            key={interview.id}
            initial={reducedMotion ? false : { opacity: 0, y: 20 }}
            animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            transition={reducedMotion ? undefined : { duration: 0.4, delay: Math.min(idx, 8) * 0.1 }}
          >
            <Card>
              <CardHeader>
                <MessageSquare className="size-6 text-foreground mb-3" />
                <CardTitle className="text-lg">{interview.title}</CardTitle>
                <CardDescription>{interview.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-2"><Clock className="size-4" /> Duration</span>
                  <span className="font-medium">{interview.duration_minutes} min</span>
                </div>
                {interview.format ? (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground flex items-center gap-2"><Video className="size-4" /> Format</span>
                    <span className="font-medium">{interview.format}</span>
                  </div>
                ) : null}
                {interview.questions.length ? (
                  <details>
                    <summary className="flex min-h-11 cursor-pointer items-center font-medium">
                      Practice questions ({interview.questions.length})
                    </summary>
                    <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
                      {interview.questions.map((question, i) => <li key={i}>{question}</li>)}
                    </ol>
                  </details>
                ) : null}
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </PageContainer>
  );
}
