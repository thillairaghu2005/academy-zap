"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Download, Printer, ShieldCheck } from "lucide-react";

import { formatLongEnglishDate } from "@/lib/format";
import { listMyLearning } from "@/lib/fixtures/services/content";
import { listAssessments } from "@/lib/fixtures/services/assessment";
import { listLabs } from "@/lib/data/lab-facade";
import { mockAttempts } from "@/lib/fixtures/seed/assessment";
import { mockLabSessions } from "@/lib/fixtures/seed/labs";
import { subscribeDemoStorage } from "@/lib/fixtures/store/storage";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

interface TranscriptEntry {
  id: string;
  title: string;
  type: "Course" | "Assessment" | "Hands-on Lab";
  completedDate: string;
  result: string;
  ceus: number;
  provider: string;
  verificationRef: string;
}

export function ProfileTranscript({ learnerName: _learnerName }: { learnerName: string }) {
  const { user } = useSession();
  const userId = user?.id ?? "";
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => subscribeDemoStorage(() => setTick((t) => t + 1)), []);

  const learningQuery = useQuery({
    queryKey: ["my-learning", userId],
    queryFn: () => listMyLearning(userId),
    enabled: Boolean(userId),
  });

  const assessmentsQuery = useQuery({
    queryKey: ["assessments"],
    queryFn: () => listAssessments(),
  });

  const labsQuery = useQuery({
    queryKey: ["labs", ""],
    queryFn: () => listLabs(),
  });

  const records = React.useMemo<TranscriptEntry[]>(() => {
    void tick;
    const out: TranscriptEntry[] = [];

    for (const item of learningQuery.data ?? []) {
      if (item.enrollment.status === "completed") {
        out.push({
          id: `course-${item.course.id}`,
          title: item.course.title,
          type: "Course",
          completedDate: formatLongEnglishDate(item.enrollment.updated_at),
          result: "100% Completed",
          ceus: Math.max(0.5, Number((item.course.estimated_hours * 0.1).toFixed(1))),
          provider: item.course.instructor_name,
          verificationRef: `cred-${item.course.id.slice(0, 8)}`,
        });
      }
    }

    const asmById = new Map((assessmentsQuery.data ?? []).map((a) => [a.id, a]));
    for (const attempt of mockAttempts.values()) {
      if (attempt.user_id !== userId || !attempt.passed) continue;
      const asm = asmById.get(attempt.assessment_id);
      const pct = attempt.total_score
        ? Math.round((attempt.score / attempt.total_score) * 100)
        : 100;
      out.push({
        id: `asm-${attempt.attempt_id}`,
        title: asm?.title ?? attempt.assessment_id,
        type: "Assessment",
        completedDate: formatLongEnglishDate(attempt.submitted_at ?? attempt.started_at),
        result: `${pct}% (Passed)`,
        ceus: 0.5,
        provider: "Zapsters Assessment Engine",
        verificationRef: attempt.attempt_id.slice(0, 14),
      });
    }

    const labById = new Map((labsQuery.data ?? []).map((l) => [l.id, l]));
    for (const sess of mockLabSessions.values()) {
      if (sess.user_id !== userId || sess.status !== "completed") continue;
      const lab = labById.get(sess.lab_id);
      out.push({
        id: `lab-${sess.session_id}`,
        title: lab?.title ?? sess.lab_id,
        type: "Hands-on Lab",
        completedDate: formatLongEnglishDate(sess.ended_at ?? sess.provisioned_at),
        result: `${sess.objectives_completed.length} Objectives Verified`,
        ceus: 0.4,
        provider: "Zapsters Lab Sandbox",
        verificationRef: sess.session_id.slice(0, 14),
      });
    }

    return out;
  }, [assessmentsQuery.data, labsQuery.data, learningQuery.data, tick, userId]);

  const totalCEUs = records.reduce((sum, r) => sum + r.ceus, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <span className="text-xs font-medium text-muted-foreground">
            Total earned CEUs: <strong className="text-foreground">{totalCEUs.toFixed(1)}</strong>
          </span>
          <h3 className="font-display text-base font-semibold text-foreground">
            Learning Record &amp; Transcript
          </h3>
          <p className="text-xs text-muted-foreground">
            Generated exclusively from verified course completions, passed assessments, and completed lab sessions.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            disabled={records.length === 0}
            className="h-8 gap-1.5 text-xs font-semibold"
          >
            <Printer className="size-3.5" />
            Print
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={() => window.print()}
            disabled={records.length === 0}
            className="h-8 gap-1.5 text-xs font-semibold"
          >
            <Download className="size-3.5" />
            Export PDF
          </Button>
        </div>
      </div>

      {records.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No completed records yet"
          description="Your transcript populates automatically as you complete courses, pass assessments, and verify sandbox labs."
          primaryAction={
            <Button size="sm" asChild>
              <Link href="/courses">Explore courses</Link>
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Module / Credential</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Completed</th>
                <th className="px-4 py-3">Result</th>
                <th className="px-4 py-3">CEUs</th>
                <th className="px-4 py-3">Record ID</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id} className="transition-colors hover:bg-surface-1">
                  <td className="px-4 py-3.5">
                    <p className="text-xs font-semibold leading-snug text-foreground">
                      {record.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{record.provider}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge variant="outline" className="text-[10px] uppercase">
                      {record.type}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground">
                    {record.completedDate}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-foreground">{record.result}</td>
                  <td className="px-4 py-3.5 font-semibold tabular-nums text-foreground">
                    {record.ceus.toFixed(1)}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <ShieldCheck className="size-3.5 shrink-0 text-foreground" />
                      <span className="max-w-[120px] truncate">{record.verificationRef}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
