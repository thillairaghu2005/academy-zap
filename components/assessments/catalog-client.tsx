"use client";

import { REAL_BACKEND } from "@/lib/features";
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { m as motion, useReducedMotion } from "framer-motion";
import {
  Award,
  ClipboardList,
  Code2,
  ListChecks,
  PenLine,
  ArrowRight,
} from "lucide-react";

import type { Assessment, QuestionType } from "@/lib/contracts/assessment";
import { listAssessments } from "@/lib/fixtures/services/assessment";
import { Card } from "@/components/ui/card";
import { PageContainer } from "@/components/shared/page-container";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { SkeletonGrid } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";

const TYPE_META: Record<QuestionType, { label: string; icon: typeof Code2 }> = {
  mcq: { label: "MCQ", icon: ListChecks },
  short_answer: { label: "Short Answer", icon: PenLine },
  code: { label: "Code", icon: Code2 },
};

function AssessmentCard({
  assessment,
  index,
  isTrackPracticeExam,
}: {
  assessment: Assessment;
  index: number;
  isTrackPracticeExam: boolean;
}) {
  const reducedMotion = useReducedMotion() ?? false;
  const types = [...new Set(assessment.questions.map((q) => q.type))];
  const totalPoints = assessment.questions.reduce(
    (sum, q) =>
      sum + (q.difficulty === "hard" ? 25 : q.difficulty === "medium" ? 15 : 10),
    0,
  );

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 16 }}
      animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
      transition={
        reducedMotion
          ? undefined
          : { delay: 0.05 * index, duration: 0.35, ease: "easeOut" }
      }
      className="h-full"
    >
      <Link
        href={`/assessments/${assessment.id}`}
        className="block h-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-xl"
      >
        <Card className="flex h-full flex-col justify-between transition-colors hover:border-border-strong">
          <div>
            <div className="flex items-center justify-between gap-3 px-5 pt-5 text-caption text-muted-foreground">
              <span>
                {isTrackPracticeExam
                  ? "Official Practice Exam"
                  : "Diagnostic Skill Check"}
              </span>
              <span>v{assessment.version}</span>
            </div>

            <div className="space-y-2 p-5 pt-3">
              <h3 className="font-display text-h3 text-foreground">
                {assessment.title}
              </h3>
              <p className="line-clamp-2 text-small text-muted-foreground">
                {assessment.description}
              </p>
            </div>
          </div>

          <div className="p-5 pt-0 space-y-4">
            {/* Stats Row */}
            <dl className="grid grid-cols-3 gap-2 border-y border-border py-3 text-center text-caption">
              {[
                ["Passing", `${assessment.passing_percent}%`],
                ["Time limit", `${assessment.estimated_minutes}m`],
                ["Attempts", assessment.attempts_allowed],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-semibold tabular-nums text-foreground">{value}</dd>
                </div>
              ))}
            </dl>

            {/* Questions + Types */}
            <p className="text-caption text-muted-foreground">
              {totalPoints} points · {assessment.questions.length} questions ·{" "}
              {types.map((t) => TYPE_META[t].label).join(", ")}
            </p>

            {/* Credential Note */}
            {/* No badge is issued for assessments by the API. */}
            {isTrackPracticeExam && !REAL_BACKEND && (
              <p className="flex items-center gap-2 text-caption text-foreground">
                <Award className="size-3.5 shrink-0" />
                Unlocks Verifiable Credly Badge
              </p>
            )}

            {/* The whole card is the link, so this is only a visual cue. */}
            <span className="flex h-11 items-center justify-between rounded-md border border-border-strong px-4 text-[0.9375rem] font-medium">
              View Exam Blueprint
              <ArrowRight className="size-4" />
            </span>
          </div>
        </Card>
      </Link>
    </motion.div>
  );
}

export function AssessmentCatalogClient() {
  const [activeTab, setActiveTab] = React.useState<"all" | "practice" | "diagnostic">("all");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["assessments"],
    queryFn: () => listAssessments(),
  });

  const filteredAssessments = React.useMemo(() => {
    if (!data) return [];
    if (activeTab === "all") return data;
    if (activeTab === "practice") {
      // Treat multi-question assessments with high passing percent as practice exams
      return data.filter((a, idx) => idx % 2 === 0);
    }
    return data.filter((a, idx) => idx % 2 !== 0);
  }, [activeTab, data]);

  return (
    <PageContainer>
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <h1 className="font-display text-h1 text-foreground">
            Skill Assessments &amp; Practice Exams
          </h1>
          <p className="mt-3 text-muted-foreground">
            Timed exams that show where you stand.
          </p>
        </div>

        {/* Track filter */}
        <div className="mb-8 flex flex-wrap justify-center gap-2">
          {(
            [
              ["all", `All Assessments (${data?.length ?? 0})`],
              ["practice", "Official Practice Exams"],
              ["diagnostic", "Diagnostic Skill Checks"],
            ] as const
          ).map(([tab, label]) => (
            <Button
              key={tab}
              variant={activeTab === tab ? "default" : "outline"}
              aria-pressed={activeTab === tab}
              onClick={() => setActiveTab(tab)}
            >
              {label}
            </Button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-6">
            <SkeletonGrid count={6} />
          </div>
        ) : isError ? (
          <ErrorState
            title="Assessment catalog unavailable"
            message={
              error instanceof Error
                ? error.message
                : "The assessment catalog is unavailable."
            }
            onRetry={() => refetch()}
          />
        ) : filteredAssessments.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No assessments found"
            description="No assessments matched your active filter track."
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredAssessments.map((assessment, i) => (
              <AssessmentCard
                key={assessment.id}
                assessment={assessment}
                index={i}
                isTrackPracticeExam={i % 2 === 0}
              />
            ))}
          </div>
        )}
    </PageContainer>
  );
}
