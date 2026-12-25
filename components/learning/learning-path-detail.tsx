"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, Download, Layers } from "lucide-react";

import {
  computePathProgress,
  enrollInLearningPath,
  getLearningPath,
} from "@/lib/data/learning-paths";
import { listMyLearning } from "@/lib/fixtures/services/content";
import { mockLabSessions } from "@/lib/fixtures/seed/labs";
import { mockAttempts } from "@/lib/fixtures/seed/assessment";
import { mockSubmissions } from "@/lib/fixtures/seed/judge";
import { subscribeDemoStorage } from "@/lib/fixtures/store/storage";
import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";

const MILESTONE_LABEL = {
  course: "Course",
  lab: "Hands-on Lab",
  assessment: "Assessment",
  challenge: "Code Challenge",
} as const;

export function LearningPathDetail({ id }: { id: string }) {
  const { user } = useSession();
  const userId = user?.id ?? "";
  const [storageTick, setStorageTick] = React.useState(0);

  React.useEffect(() => {
    return subscribeDemoStorage(() => setStorageTick((t) => t + 1));
  }, []);

  const path = React.useMemo(() => {
    void storageTick;
    return getLearningPath(id);
  }, [id, storageTick]);

  const learningQuery = useQuery({
    queryKey: ["my-learning", userId],
    queryFn: () => listMyLearning(userId),
    enabled: Boolean(userId),
  });

  const progress = React.useMemo(() => {
    if (!path) return null;
    void storageTick;
    const enrollments = (learningQuery.data ?? []).map((item) => item.enrollment);
    const labs = [...mockLabSessions.values()].filter((s) => !userId || s.user_id === userId);
    const attempts = [...mockAttempts.values()].filter((a) => !userId || a.user_id === userId);
    const solvedProblems = new Set(
      [...mockSubmissions.values()]
        .filter((s) => (!userId || s.user_id === userId) && s.verdict === "accepted")
        .map((s) => s.problem_id),
    );
    return computePathProgress(path, userId, enrollments, labs, attempts, solvedProblems);
  }, [learningQuery.data, path, storageTick, userId]);

  if (!path || !progress) {
    return (
      <PageContainer narrow className="py-12">
        <EmptyState
          icon={Layers}
          title="Learning path not found"
          description="This pathway does not exist or is no longer published."
          primaryAction={
            <Button variant="outline" asChild>
              <Link href="/learning-paths">Browse learning paths</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const allMilestones = path.stages.flatMap((s) => s.milestones);
  const nextMilestone =
    allMilestones.find((m) => !progress.completedMilestoneIds.has(m.id)) ??
    allMilestones[0];

  const handleEnroll = () => {
    if (!userId) return;
    enrollInLearningPath(path.id, userId);
    toast.success(`Enrolled in ${path.title}.`);
  };

  const handleDownloadSyllabus = () => {
    const lines = [
      `ZAPSTERS ACADEMY — LEARNING PATH SYLLABUS`,
      `======================================================================`,
      `PATH:           ${path.title}`,
      `ROLE:           ${path.role}`,
      `DOMAIN:         ${path.category}`,
      `DIFFICULTY:     ${path.difficulty}`,
      `ESTIMATED TIME: ${path.estimatedHours} hours`,
      `CREDENTIAL:     ${path.credentialTitle}`,
      ``,
      `OVERVIEW:`,
      path.description,
      ``,
      `TARGET AUDIENCE:`,
      ...path.targetAudience.map((a) => `- ${a}`),
      ``,
      `PREREQUISITES:`,
      ...path.prerequisites.map((r) => `- ${r}`),
      ``,
      `SKILLS DEVELOPED:`,
      path.skills.join(", "),
      ``,
      `ORDERED MODULES:`,
      ...path.stages.flatMap((stage) => [
        `\n[Stage ${stage.stageNumber}: ${stage.title}]`,
        stage.subtitle,
        ...stage.milestones.map(
          (m, idx) =>
            `  ${stage.stageNumber}.${idx + 1} [${MILESTONE_LABEL[m.kind]}] ${m.title} (${m.durationLabel})`,
        ),
      ]),
      ``,
      `COMPLETION REQUIREMENTS:`,
      ...path.completionRequirements.map((req) => `- ${req}`),
      ``,
      `CAPSTONE PROJECT:`,
      `${path.capstoneProject.title}: ${path.capstoneProject.description}`,
      `Deliverable: ${path.capstoneProject.deliverable}`,
    ].join("\n");

    const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${path.slug}-syllabus.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Learning path syllabus downloaded.");
  };

  return (
    <PageContainer className="pb-16">
      <Link
        href="/learning-paths"
        className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to Learning Paths
      </Link>

      <div className="mb-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-start">
        <div className="max-w-3xl">
          <h1 className="font-display text-h1 text-foreground">{path.title}</h1>
          <p className="mt-3 leading-relaxed text-muted-foreground">{path.description}</p>
          <p className="mt-3 text-sm text-muted-foreground">
            <span className="capitalize">{path.difficulty}</span> · {path.category} · {path.role} ·{" "}
            {path.estimatedHours} hours · {path.stages.length} stages · {allMilestones.length} modules
          </p>
        </div>

        <Card className="w-full shrink-0 space-y-3 p-5 lg:w-80">
          <div className="flex items-center justify-between text-sm font-semibold">
            <h2>Progress</h2>
            <span className="tabular-nums">{user ? `${progress.progressPct}%` : "Not started"}</span>
          </div>
          <Progress value={user ? progress.progressPct : 0} className="h-2 bg-secondary" indicatorClassName="bg-primary" />
          <p className="text-sm text-muted-foreground">
            {user
              ? `${progress.completedCount} of ${progress.totalCount} milestones complete`
              : "Sign in to enroll and track progress."}
          </p>
          <p className="text-sm text-muted-foreground">
            Credential: <span className="text-foreground">{path.credentialTitle}</span>
          </p>

          {!user ? (
            <Button className="w-full" asChild>
              <Link href={`/login?next=${encodeURIComponent(`/learning-paths/${path.id}`)}`}>Sign in to start</Link>
            </Button>
          ) : !progress.enrolled ? (
            <Button className="w-full" onClick={handleEnroll}>
              Enroll in path
            </Button>
          ) : nextMilestone ? (
            <Button className="w-full" asChild>
              <Link href={nextMilestone.url}>
                {progress.status === "completed" ? "Review first module" : "Continue next step"}
              </Link>
            </Button>
          ) : null}
        </Card>
      </div>

      <Tabs defaultValue="roadmap" className="gap-6">
        <TabsList className="border border-border bg-card p-1 group-data-horizontal/tabs:h-auto">
          <TabsTrigger value="roadmap" className="min-h-11 px-4 text-muted-foreground">
            Curriculum
          </TabsTrigger>
          <TabsTrigger value="overview" className="min-h-11 px-4 text-muted-foreground">
            Requirements
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Ordered Stages & Milestones */}
        <TabsContent value="roadmap" className="space-y-8">
          {path.stages.map((stage) => (
            <section key={stage.stageNumber}>
              <h2 className="font-display text-h3 text-foreground">
                {stage.title}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{stage.subtitle}</p>

              <Card className="mt-3">
                <ul className="divide-y divide-border">
                  {stage.milestones.map((item) => {
                    const isCompleted = progress.completedMilestoneIds.has(item.id);
                    const isInProgress = progress.inProgressMilestoneIds.has(item.id);
                    const action = isCompleted ? "Review" : isInProgress ? "Continue" : "Open";

                    return (
                      <li key={item.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <h3 className="font-medium text-foreground">{item.title}</h3>
                          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                            <span>
                              {MILESTONE_LABEL[item.kind]} · {item.durationLabel} · +{item.xpReward} XP
                            </span>
                            {isCompleted ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                                <CheckCircle2 className="size-3.5" />
                                Completed
                              </span>
                            ) : isInProgress ? (
                              <span className="font-semibold text-foreground">In progress</span>
                            ) : null}
                          </p>
                        </div>
                        <Button variant={isInProgress ? "default" : "outline"} className="shrink-0" asChild>
                          <Link href={item.url} aria-label={`${action} ${item.title}`}>
                            {action}
                          </Link>
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </section>
          ))}
        </TabsContent>

        {/* Tab 2: Target Audience, Prerequisites, Skills, Requirements & Capstone */}
        <TabsContent value="overview" className="space-y-6">
          <Card className="space-y-8 p-5 sm:p-8">
            {[
              { title: "Who it is for", items: path.targetAudience },
              { title: "Prerequisites", items: path.prerequisites },
              { title: "Skills you will develop", items: path.skills },
              { title: "To complete the path", items: path.completionRequirements },
            ].map((section) => (
              <section key={section.title}>
                <h2 className="font-display text-h3 text-foreground">{section.title}</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}

            <section>
              <h2 className="font-display text-h3 text-foreground">Capstone: {path.capstoneProject.title}</h2>
              <p className="mt-2 text-muted-foreground">{path.capstoneProject.description}</p>
              <p className="mt-2 font-medium">Deliverable: {path.capstoneProject.deliverable}</p>
            </section>

            <Button variant="outline" onClick={handleDownloadSyllabus}>
              <Download className="size-4" />
              Download syllabus
            </Button>
          </Card>
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
