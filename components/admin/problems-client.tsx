"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { AdminProblem } from "@/lib/contracts/judge";
import {
  listStudioProblems,
  setStudioProblemPublished,
} from "@/lib/fixtures/services/problem-studio";
import { useSession } from "@/components/providers/session-provider";
import { PageContainer } from "@/components/shared/page-container";
import { DataTable, type DataTableColumn } from "@/components/admin/data-table";
import { CourseStatusBadge, DifficultyBadge } from "@/components/admin/status-badges";
import { ProblemEditor } from "@/components/admin/problem-editor";
import { Button } from "@/components/ui/button";

export function AdminProblemsClient() {
  const { user } = useSession();

  const queryClient = useQueryClient();
  // "new" is the blank editor, null the table.
  const [editing, setEditing] = React.useState<AdminProblem | "new" | null>(null);

  const problemsQuery = useQuery({
    queryKey: ["admin-problems"],
    queryFn: () => listStudioProblems(),
    enabled: Boolean(user),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin-problems"] });
    void queryClient.invalidateQueries({ queryKey: ["judge-problems"] });
    void queryClient.invalidateQueries({ queryKey: ["judge-problem"] });
  };
  const publish = useMutation({
    mutationFn: (p: AdminProblem) => setStudioProblemPublished(p.id, !p.published),
    onSuccess: (p) => {
      toast.success(p.published ? "Published." : "Unpublished.");
      refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Please try again."),
  });

  const columns: DataTableColumn<AdminProblem>[] = [
    {
      key: "title",
      header: "Problem",
      sortable: true,
      sortValue: (p) => p.title,
      cell: (p) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{p.title}</p>
          <p className="truncate text-xs text-muted-foreground">{p.slug}</p>
        </div>
      ),
    },
    {
      key: "difficulty",
      header: "Difficulty",
      sortable: true,
      sortValue: (p) => p.difficulty,
      cell: (p) => <DifficultyBadge difficulty={p.difficulty} />,
    },
    {
      key: "published",
      header: "Status",
      cell: (p) => <CourseStatusBadge status={p.published ? "published" : "draft"} />,
    },
    {
      key: "topics",
      header: "Topics",
      cell: (p) => (
        <span className="text-xs text-muted-foreground">
          {p.topics.join(", ") || "—"}
        </span>
      ),
    },
    {
      key: "hidden_cases",
      header: "Hidden tests",
      sortable: true,
      sortValue: (p) => p.hidden_cases.length,
      cell: (p) => <span className="tabular-nums">{p.hidden_cases.length}</span>,
    },
    {
      key: "time_limit_ms",
      header: "Time limit",
      sortable: true,
      sortValue: (p) => p.time_limit_ms,
      cell: (p) => (
        <span className="tabular-nums">
          {(p.time_limit_ms / 1000).toFixed(1)}s
        </span>
      ),
    },
  ];

  if (editing) {
    return (
      <ProblemEditor
        problem={editing === "new" ? undefined : editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          refresh();
          setEditing(null);
        }}
      />
    );
  }

  return (
    <PageContainer>
      <div>
        <h1 className="font-display text-h1">
          Problems
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Judge problems. Drafts are hidden from learners.
        </p>
      </div>

      <div className="mt-6">
        <DataTable
          columns={columns}
          rows={problemsQuery.data ?? []}
          rowKey={(p) => p.id}
          loading={problemsQuery.isLoading}
          error={problemsQuery.isError}
          errorMessage={
            problemsQuery.error instanceof Error
              ? problemsQuery.error.message
              : undefined
          }
          onRetry={() => problemsQuery.refetch()}
          searchPlaceholder="Search problems…"
          searchText={(p) => `${p.title} ${p.slug} ${p.topics.join(" ")}`}
          filters={[
            {
              id: "difficulty",
              label: "difficulty",
              options: [
                { value: "easy", label: "Easy" },
                { value: "medium", label: "Medium" },
                { value: "hard", label: "Hard" },
              ],
              match: (p, value) => p.difficulty === value,
            },
          ]}
          toolbar={<Button onClick={() => setEditing("new")}>New problem</Button>}
          actions={(p) => (
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" aria-label={`Edit ${p.title}`} onClick={() => setEditing(p)}>
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                aria-label={`${p.published ? "Unpublish" : "Publish"} ${p.title}`}
                disabled={publish.isPending}
                onClick={() => publish.mutate(p)}
              >
                {p.published ? "Unpublish" : "Publish"}
              </Button>
            </div>
          )}
          emptyTitle="No problems"
          emptyDescription="Create the first one."
        />
      </div>
    </PageContainer>
  );
}
