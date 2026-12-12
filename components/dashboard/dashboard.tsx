"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { m as motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Flame,
  LoaderCircle,
  Megaphone,
  ShieldAlert,
  Trophy,
} from "lucide-react";

import type { SurfaceMeta } from "@/lib/surfaces";
import { surfaces } from "@/lib/surfaces";
import { getProgressContext } from "@/lib/data/demo/gamification";
import { listAnnouncements } from "@/lib/data/learning-paths";
import { subscribeDemoStorage } from "@/lib/demo/storage";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageContainer } from "@/components/shared/page-container";
import { MyLearning } from "@/components/dashboard/my-learning";
import { useSession } from "@/components/providers/session-provider";
import { OnboardingDialog } from "@/components/dashboard/onboarding-dialog";
import { Progress } from "@/components/ui/progress";
import { ProgressPulse } from "@/components/dashboard/progress-pulse";
import { AnimatedNumber } from "@/components/motion/animated-number";

function SurfaceCard({ surface }: { surface: SurfaceMeta }) {
  const Icon = surface.icon;
  const statusLabel = surface.status === "shipped" ? "Live now" : surface.status === "next" ? "Coming next" : "Preview";

  return (
    <Link href={surface.href} className="group block h-full rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
      <Card className="relative h-full overflow-hidden transition-[border-color,box-shadow] duration-200 group-hover:border-border-strong group-hover:shadow-md">
        <div className={cn("absolute inset-x-0 top-0 h-0.5", surface.status === "shipped" ? "bg-primary" : "bg-border-strong")} />
        <CardHeader className="flex-row items-start gap-3 space-y-0">
          <Icon className="size-5 shrink-0 text-foreground mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <CardTitle className="text-base">{surface.title}</CardTitle>
                <p className="text-xs text-muted-foreground">{surface.navLabel}</p>
              </div>
              <span className="shrink-0 rounded-full border border-border bg-surface-1 px-2 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                {surface.stage}
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {surface.tagline}
          </p>
          <div className="mt-4 flex items-center justify-between gap-3 pt-2">
            <span className="text-[11px] font-medium text-muted-foreground">
              {statusLabel}
            </span>
            <span className="flex items-center gap-1.5 text-xs font-medium text-foreground sm:opacity-0 sm:transition-opacity sm:duration-200 sm:group-hover:opacity-100">
              Open
            <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function MomentumPanel({ userId, isStaff }: { userId: string; isStaff: boolean }) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["progress-context", userId],
    queryFn: () => getProgressContext(userId),
    enabled: Boolean(userId),
    retry: false,
  });

  const isMissingContext =
    isError &&
    error instanceof Error &&
    ((error as { code?: string }).code === "user_not_found" ||
      (error as { status?: number }).status === 404);

  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Momentum</p>
        <Trophy className="size-4 text-foreground" aria-hidden="true" />
      </div>
      {isLoading ? (
        <LoaderCircle className="mt-5 size-5 animate-spin text-foreground" aria-label="Loading momentum" />
      ) : isMissingContext ? (
        <div className="mt-4 space-y-2.5">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {isStaff
              ? "Staff workspace active. Learner XP and streaks begin once you enroll and complete a lesson."
              : "Your rank and streak begin after your first verified lesson, lab, or assessment."}
          </p>
          <Link
            href={isStaff ? "/admin" : "/courses"}
            className="inline-flex items-center gap-1 text-xs font-semibold text-foreground underline outline-none hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {isStaff ? "Open admin console" : "Browse courses"} <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : isError ? (
        <div className="mt-4 space-y-2" role="alert">
          <p className="text-xs text-destructive">Unable to load rank and streak right now.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="text-xs font-semibold text-foreground underline outline-none hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      ) : data ? (
        <>
          {data.freeze_status === "frozen_pending_review" ? (
            <p className="mt-3 flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-2.5 py-1.5 text-[11px] font-medium text-foreground">
              <ShieldAlert className="size-3.5 shrink-0" />
              Progress frozen pending review
            </p>
          ) : null}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <p className="font-display text-xl font-semibold tracking-[-0.03em]">{data.rank.rank_name}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">Level {data.rank.level} rank</p>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <Flame className="size-3.5 text-foreground" />
                <p className="font-display text-xl font-semibold tabular-nums">
                  <AnimatedNumber value={data.streak.current_streak_days} countUpOnMount />
                </p>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">Day streak</p>
            </div>
          </div>
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Next rank</span>
              <span className="font-medium tabular-nums text-foreground">{data.rank.rank_progress_pct}%</span>
            </div>
            <Progress value={data.rank.rank_progress_pct} className="h-1.5 bg-primary/10" indicatorClassName="bg-primary" />
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
              <span><span className="font-semibold text-foreground">{(data.rank.completion_xp + data.rank.mastery_xp).toLocaleString()}</span> total XP</span>
              <span><span className="font-semibold text-foreground">{data.rank.rank_progress_pct}%</span> to next rank</span>
            </div>
          </div>
          <Link href="/rank" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-foreground outline-none underline hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring">
            View rank details <ArrowRight className="size-3.5" />
          </Link>
        </>
      ) : (
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">Your rank appears after your first verified effort.</p>
      )}
    </div>
  );
}


export function Dashboard() {
  const { user, isAdmin, isInstructor } = useSession();
  const reducedMotion = useReducedMotion() ?? false;
  const firstName = user?.display_name.split(" ")[0] ?? "there";
  const [announcements, setAnnouncements] = React.useState(() =>
    listAnnouncements(false).filter((a) => a.audience === "all" || a.audience === "learners"),
  );

  React.useEffect(() => {
    return subscribeDemoStorage(() =>
      setAnnouncements(
        listAnnouncements(false).filter((a) => a.audience === "all" || a.audience === "learners"),
      ),
    );
  }, []);

  return (
    <PageContainer className="pt-8 sm:pt-10">
      <OnboardingDialog />
      {announcements.length > 0 && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-border bg-surface-1 p-4">
          <Megaphone className="mt-0.5 size-4 shrink-0 text-foreground" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-foreground">{announcements[0]!.title}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{announcements[0]!.body}</p>
          </div>
          <Link href="/learning-paths" className="shrink-0 text-xs font-semibold text-foreground hover:underline">
            Explore paths
          </Link>
        </div>
      )}
      {/* Hero */}
      <motion.section
        initial={reducedMotion ? false : { opacity: 0, y: 16 }}
        animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
        transition={reducedMotion ? undefined : { duration: 0.5, ease: "easeOut" }}
        className="relative overflow-hidden rounded-xl border border-border/80 bg-card"
      >
        {/* Removed decorative background elements for a cleaner workspace feel */}

        <div className="relative z-10 grid gap-8 px-6 py-9 sm:px-10 sm:py-11 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Zapsters Academy Workspace
            </p>
            <h1 className="mt-4 max-w-2xl font-display text-h1 font-semibold leading-tight">
              Welcome back, {firstName}.
              <br />
              <span className="text-muted-foreground">Learn. Build. Prove.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
              Continue your structured learning path, practice inside isolated labs and the code judge, and build verifiable technical credentials.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button variant="default" size="lg" asChild>
                <Link href="/courses">Explore catalog <ArrowRight /></Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link href="/learning-paths">Learning paths</Link>
              </Button>
            </div>
          </div>
          <div className="grid min-w-[230px] gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="text-xs font-medium text-muted-foreground">Methodology</div>
              <p className="mt-2 font-display text-lg font-semibold tracking-[-0.02em]">
                Learn the technology. Build the capability. Prove the skill.
              </p>
            </div>
            <MomentumPanel userId={user?.id ?? ""} isStaff={isAdmin || isInstructor} />
          </div>
        </div>
      </motion.section>

      {/* My learning — enrollments + progress from the mock state */}
      <MyLearning />

      <ProgressPulse userId={user?.id ?? ""} />

      {/* Surfaces */}
      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-h2">
              Explore the platform
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Courses, judge, labs, assessments, ranks and commerce — pick a
              surface and start.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {surfaces.map((surface, i) => (
            <motion.div
              key={surface.slug}
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              transition={reducedMotion ? undefined : { delay: 0.04 * i, duration: 0.4, ease: "easeOut" }}
            >
              <SurfaceCard surface={surface} />
            </motion.div>
          ))}
        </div>
      </section>
    </PageContainer>
  );
}
