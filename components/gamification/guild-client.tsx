"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Users } from "lucide-react";

import type { GuildVsGuild } from "@/lib/contracts/gamification";
import { getGuildBoard, getGuildVsGuild } from "@/lib/fixtures/services/gamification";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonGrid, SkeletonLines } from "@/components/shared/skeletons";
import { cn } from "@/lib/utils";

const SkillTree = dynamic(
  () => import("@/components/gamification/skill-tree").then((module) => module.SkillTree),
  {
    ssr: false,
    loading: () => <div className="h-[460px] rounded-xl border border-border bg-card" aria-label="Loading skill tree" />,
  },
);

const SkillRadar = dynamic(
  () => import("@/components/gamification/skill-radar").then((module) => module.SkillRadar),
  { ssr: false },
);

export function GuildClient() {
  const { user } = useSession();

  const boardQuery = useQuery({
    queryKey: ["guild-board", user?.id ?? "anonymous"],
    queryFn: () => getGuildBoard(user?.id ?? ""),
    enabled: !!user,
    retry: false,
  });
  const vsQuery = useQuery({
    queryKey: ["guild-vs", user?.id ?? "anonymous"],
    queryFn: () => getGuildVsGuild(user?.id ?? ""),
    enabled: !!user,
    retry: false,
  });

  const board = boardQuery.data;
  const vs = vsQuery.data;

  return (
    <PageContainer className="pb-20">
      <div className="mb-10">
        {!user ? (
          <div className="max-w-2xl">
            <h1 className="font-display text-h1">Collaborate and Conquer</h1>
            <p className="mt-2 text-muted-foreground">Pool your XP. Take on rival guilds.</p>
          </div>
        ) : board ? (
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">Global Rank #{board.guild_rank_global}</p>
              <h1 className="mt-2 break-words font-display text-h1">{board.name}</h1>
            </div>
            <dl className="flex gap-10">
              <div>
                <dt className="text-sm text-muted-foreground">Weekly XP</dt>
                <dd className="font-display text-h2 tabular-nums">{board.combined_xp_this_week.toLocaleString()}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Members</dt>
                <dd className="font-display text-h2 tabular-nums">{board.member_count}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <SkeletonLines count={3} className="max-w-xl" />
        )}
      </div>

        {!user ? (
          <EmptyState
            icon={Users}
            title="Sign in to view your guild"
            description="Guild boards appear once you're signed in."
            primaryAction={
              <Button size="sm" asChild>
                <Link href="/login">Sign in</Link>
              </Button>
            }
          />
        ) : boardQuery.isLoading ? (
          <div className="space-y-8">
            <SkeletonGrid count={3} />
          </div>
        ) : boardQuery.isError || !board ? (
          boardQuery.error instanceof Error && (boardQuery.error as { code?: string }).code === "no_guild" ? (
            <EmptyState icon={Users} title="No guild yet" description="Join a guild to practice with peers and climb the team board." primaryAction={<Button size="sm" asChild><Link href="/courses">Find your path</Link></Button>} secondaryAction={<Button size="sm" variant="outline" onClick={() => boardQuery.refetch()}>Refresh guilds</Button>} />
          ) : <ErrorState title="Guild board unavailable" message={boardQuery.error instanceof Error ? boardQuery.error.message : "The guild service is not responding."} code={boardQuery.error instanceof Error ? (boardQuery.error as { code?: string }).code : undefined} onRetry={() => boardQuery.refetch()} />
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Main column: objectives and members */}
            <div className="flex min-w-0 flex-col gap-10 lg:col-span-8">
              <section>
                <h2 className="mb-4 font-display text-h3">Weekly Objectives</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Card className="p-5">
                    <h3 className="font-semibold">XP Surge</h3>
                    <p className="mt-1 text-sm text-muted-foreground">Reach 50,000 combined XP</p>
                    <div className="mt-6 flex justify-between gap-2 text-sm font-medium">
                      <span>{board.combined_xp_this_week.toLocaleString()} / 50,000</span>
                      <span>{Math.min(100, Math.round((board.combined_xp_this_week / 50000) * 100))}%</span>
                    </div>
                    <Progress className="mt-2" value={(board.combined_xp_this_week / 50000) * 100} aria-label="XP Surge progress" />
                  </Card>

                  <Card className="p-5">
                    <h3 className="font-semibold">Rival Dominance</h3>
                    <p className="mt-1 text-sm text-muted-foreground">Defeat top rival by 10% XP</p>
                    <div className="mt-6 text-sm font-medium">In Progress</div>
                    <Progress className="mt-2" value={65} aria-label="Rival Dominance progress" />
                  </Card>
                </div>
              </section>

              <section>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="font-display text-h3">Guild Roster</h2>
                  <span className="text-sm text-muted-foreground">{board.members.length} Members</span>
                </div>

                <Card className="divide-y divide-border overflow-hidden">
                  {board.members.map((m) => (
                    <div
                      key={m.user_id}
                      className={cn("flex items-center gap-4 px-4 py-4 sm:px-6", m.is_me && "bg-surface-3")}
                    >
                      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-md border border-border bg-card text-sm font-semibold">
                        {m.display_name
                          .split(" ")
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join("")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 font-medium">
                          <span className="truncate">{m.display_name}</span>
                          {m.is_me && <Badge variant="outline">You</Badge>}
                        </p>
                        <p className="text-sm text-muted-foreground">{m.rank_name} · Level {m.level}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-semibold tabular-nums">{m.xp_this_week.toLocaleString()} XP</p>
                        <p className="text-sm text-muted-foreground">This week</p>
                      </div>
                    </div>
                  ))}
                </Card>
              </section>
            </div>

            {/* Right rail: vs comparison + skill tree */}
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-4">
              <GuildVsCard vs={vs} />

              <SkillRadar />
              <SkillTree />
            </div>
          </div>
        )}
    </PageContainer>
  );
}

function GuildVsCard({
  vs,
}: {
  vs: GuildVsGuild | null | undefined;
}) {
  if (!vs) {
    return (
      <Card className="p-6">
        <h2 className="font-display text-h3">Guild vs Guild</h2>
        <p className="mt-2 text-sm text-muted-foreground">Rival comparison unavailable this week.</p>
      </Card>
    );
  }

  const maxXp = Math.max(
    vs.ours.combined_xp_this_week,
    ...vs.rivals.map((r) => r.combined_xp_this_week),
  );

  return (
    <Card className="p-6">
      <h2 className="font-display text-h3">Guild vs Guild</h2>
      <p className="mt-1 text-sm text-muted-foreground">This week, by combined XP.</p>

      <div className="mt-6 space-y-5">
        <VsRow name={vs.ours.name} xp={vs.ours.combined_xp_this_week} maxXp={maxXp} ours />
        {vs.rivals.map((r) => (
          <VsRow
            key={r.guild_id}
            name={r.name}
            xp={r.combined_xp_this_week}
            maxXp={maxXp}
            delta={r.delta_xp}
          />
        ))}
      </div>
    </Card>
  );
}

function VsRow({
  name,
  xp,
  maxXp,
  delta,
  ours = false,
}: {
  name: string;
  xp: number;
  maxXp: number;
  delta?: number;
  ours?: boolean;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className={cn("min-w-0 truncate", ours ? "font-semibold" : "font-medium")}>{name}</span>
        <span className="font-semibold tabular-nums">{xp.toLocaleString()}</span>
      </div>
      {delta !== undefined && (
        <p className="text-right text-sm text-muted-foreground">
          {Math.abs(delta).toLocaleString()} XP {delta >= 0 ? "Behind" : "Ahead"}
        </p>
      )}
      <Progress
        className="mt-2"
        value={maxXp > 0 ? (xp / maxXp) * 100 : 0}
        indicatorClassName={ours ? undefined : "bg-border-strong"}
        aria-label={`${name} weekly XP`}
      />
    </div>
  );
}
