"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Code2,
  Download,
  FileText,
  FlaskConical,
  Layers,
  ShieldCheck,
  Target,
  Users,
} from "lucide-react";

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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";
import { cn } from "@/lib/utils";

const MILESTONE_ICON = {
  course: BookOpen,
  lab: FlaskConical,
  assessment: ClipboardCheck,
  challenge: Code2,
} as const;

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
            <Button variant="outline" size="sm" asChild>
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
      `Positioning: Learn the technology. Build the capability. Prove the skill.`,
      `======================================================================`,
      `PATH:           ${path.title}`,
      `ROLE:           ${path.role}`,
      `DOMAIN:         ${path.category}`,
      `DIFFICULTY:     ${path.difficulty}`,
      `ESTIMATED TIME: ${path.estimatedHours} hours (${path.ceus} CEU credits)`,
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
    <PageContainer className="pb-16 pt-6 sm:pt-8">
      <div className="mb-6">
        <Link
          href="/learning-paths"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to Learning Paths
        </Link>
      </div>

      {/* Overview Header */}
      <section className="mb-8 rounded-xl border border-border bg-card p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-start">
          <div className="max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="border-border bg-secondary text-[11px] font-medium text-foreground">
                {path.difficulty}
              </Badge>
              <Badge variant="outline" className="border-border text-[11px] text-muted-foreground">
                {path.category}
              </Badge>
              <span className="text-xs text-muted-foreground">{path.role}</span>
            </div>

            <h1 className="font-display text-h1 text-foreground">
              {path.title}
            </h1>

            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {path.description}
            </p>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Clock className="size-4 text-foreground" />
                {path.estimatedHours} Hours Total
              </span>
              <span className="flex items-center gap-1.5">
                <Layers className="size-4 text-foreground" />
                {path.stages.length} Stages · {allMilestones.length} Modules
              </span>
              <span className="flex items-center gap-1.5">
                <Award className="size-4 text-foreground" />
                {path.ceus} CEU Credits
              </span>
            </div>
          </div>

          {/* Right Progress & Action Card */}
          <Card className="w-full shrink-0 border-border bg-surface-1 lg:w-80">
            <CardHeader className="p-5 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-foreground">
                  Pathway Progress
                </CardTitle>
                <span className="text-xs font-semibold tabular-nums text-foreground">
                  {user ? `${progress.progressPct}%` : "Not started"}
                </span>
              </div>
              <Progress
                value={user ? progress.progressPct : 0}
                className="h-2 bg-secondary"
                indicatorClassName="bg-primary"
              />
              {user ? (
                <p className="pt-1 text-xs text-muted-foreground">
                  {progress.completedCount} of {progress.totalCount} milestones verified
                </p>
              ) : (
                <p className="pt-1 text-xs text-muted-foreground">
                  Sign in to enroll and track milestone verification.
                </p>
              )}
            </CardHeader>
            <CardContent className="space-y-3 p-5 pt-0">
              <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
                <Award className="size-5 shrink-0 text-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {path.credentialTitle}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Issued upon completing all requirements
                  </p>
                </div>
              </div>

              {!user ? (
                <Button className="h-10 w-full text-xs font-semibold" asChild>
                  <Link href={`/login?next=${encodeURIComponent(`/learning-paths/${path.id}`)}`}>
                    Sign in to Start Path
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              ) : !progress.enrolled ? (
                <Button
                  className="h-10 w-full text-xs font-semibold"
                  onClick={handleEnroll}
                >
                  Enroll in Learning Path
                  <ArrowRight className="size-3.5" />
                </Button>
              ) : nextMilestone ? (
                <Button className="h-10 w-full text-xs font-semibold" asChild>
                  <Link href={nextMilestone.url}>
                    {progress.status === "completed" ? "Review First Module" : "Continue Next Step"}
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </section>

      <Tabs defaultValue="roadmap" className="space-y-8">
        <TabsList className="border border-border bg-surface-1 p-1">
          <TabsTrigger value="roadmap" className="gap-1.5 text-xs font-semibold">
            <Layers className="size-3.5" />
            Ordered Curriculum
          </TabsTrigger>
          <TabsTrigger value="overview" className="gap-1.5 text-xs font-semibold">
            <FileText className="size-3.5" />
            Requirements &amp; Capstone
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Ordered Stages & Milestones */}
        <TabsContent value="roadmap" className="space-y-10">
          {path.stages.map((stage) => (
            <section key={stage.stageNumber} className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Stage {stage.stageNumber}
                </p>
                <h2 className="mt-1 font-display text-lg font-semibold text-foreground">
                  {stage.title}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {stage.subtitle}
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {stage.milestones.map((item) => {
                  const isCompleted = progress.completedMilestoneIds.has(item.id);
                  const isInProgress = progress.inProgressMilestoneIds.has(item.id);
                  const Icon = MILESTONE_ICON[item.kind];

                  return (
                    <Card
                      key={item.id}
                      className={cn(
                        "flex flex-col justify-between border p-5 transition-colors",
                        isInProgress
                          ? "border-border-strong bg-surface-1"
                          : "border-border bg-card",
                      )}
                    >
                      <div>
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant="outline"
                              className="gap-1 border-border bg-secondary px-2 py-0 text-[10px] font-medium uppercase text-foreground"
                            >
                              <Icon className="size-3" />
                              {MILESTONE_LABEL[item.kind]}
                            </Badge>
                            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                              <Clock className="size-3" />
                              {item.durationLabel}
                            </span>
                          </div>

                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                              <CheckCircle2 className="size-3.5 text-foreground" />
                              Completed
                            </span>
                          ) : isInProgress ? (
                            <span className="text-xs font-semibold text-primary">
                              In Progress
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Available
                            </span>
                          )}
                        </div>

                        <h3 className="font-display text-sm font-semibold leading-snug text-foreground">
                          {item.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between pt-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          +{item.xpReward} XP
                        </span>

                        <Button
                          variant={isInProgress ? "default" : "outline"}
                          size="sm"
                          className="h-8 px-3 text-xs font-semibold"
                          asChild
                        >
                          <Link href={item.url}>
                            <span>
                              {isCompleted ? "Review" : isInProgress ? "Continue" : "Open"}
                            </span>
                            <ArrowRight className="size-3" />
                          </Link>
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </TabsContent>

        {/* Tab 2: Target Audience, Prerequisites, Skills, Requirements & Capstone */}
        <TabsContent value="overview" className="space-y-6">
          <Card className="space-y-6 border-border bg-card p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Pathway Specification &amp; Completion Criteria
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Recommended pacing: 6–8 hours per week. All progress is recorded against real course, lab, and assessment completions.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadSyllabus}
                className="shrink-0 gap-2 text-xs font-semibold"
              >
                <Download className="size-3.5" />
                Download Syllabus
              </Button>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-3">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Users className="size-3.5 text-foreground" />
                  Target Audience
                </h3>
                <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
                  {path.targetAudience.map((aud) => (
                    <li key={aud} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-foreground" />
                      <span>{aud}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Target className="size-3.5 text-foreground" />
                  Prerequisites
                </h3>
                <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
                  {path.prerequisites.map((req) => (
                    <li key={req} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-foreground" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Skills You Will Develop
              </h3>
              <div className="flex flex-wrap gap-2">
                {path.skills.map((skill) => (
                  <Badge key={skill} variant="secondary" className="text-xs">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-xl border border-border bg-surface-1 p-5 space-y-3">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground">
                  <ShieldCheck className="size-4" />
                  Completion Requirements
                </h3>
                <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
                  {path.completionRequirements.map((req) => (
                    <li key={req} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-foreground" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-border bg-surface-1 p-5 space-y-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground">
                  <Award className="size-4" />
                  Final Capstone &amp; Skill Demonstration
                </h3>
                <p className="font-display text-sm font-semibold text-foreground">
                  {path.capstoneProject.title}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {path.capstoneProject.description}
                </p>
                <p className="pt-1 text-xs font-medium text-foreground">
                  Deliverable: {path.capstoneProject.deliverable}
                </p>
              </div>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
