"use client";

import { useQuery } from "@tanstack/react-query";
import { GitFork } from "lucide-react";

import { getSkillTree } from "@/lib/fixtures/services/gamification";
import { useSession } from "@/components/providers/session-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { SkeletonLines } from "@/components/shared/skeletons";

const percent = (progress = 0) => `${Math.round(progress * 100)}%`;

export function SkillTree() {
  const { user } = useSession();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["skill-tree", user?.id ?? "anonymous"],
    queryFn: () => getSkillTree(user?.id ?? ""),
    enabled: !!user,
    retry: false,
  });

  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <p className="flex items-center gap-2 font-display text-h3">
        <GitFork className="size-4 text-foreground" /> Skill Tree
      </p>
      <p className="mt-1.5 text-small text-muted-foreground">Completion by category.</p>
      {isLoading ? (
        <div className="mt-3">
          <SkeletonLines count={4} />
        </div>
      ) : isError ? (
        <ErrorState
          title="Skill tree unavailable"
          message="The projection is unreachable right now."
          onRetry={() => refetch()}
        />
      ) : !data || data.length === 0 ? (
        <EmptyState
          icon={GitFork}
          title="No skill data yet"
          description="Complete courses to grow your tree."
        />
      ) : (
        <ul className="mt-4 flex flex-col gap-4 text-small">
          {data.map((category) => (
            <li key={category.category}>
              <p className="flex justify-between gap-3 font-medium">
                {category.category} <span>{percent(category.progress)}</span>
              </p>
              <ul className="mt-1 border-l border-border pl-3 text-muted-foreground">
                {category.children.map((skill) => (
                  <li key={skill.name} className="flex justify-between gap-3 py-0.5">
                    {skill.name} <span>{percent(skill.progress)}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
