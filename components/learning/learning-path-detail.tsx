"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Layers } from "lucide-react";

import { apiErrorMessage } from "@/lib/api/client";
import { listMyLearning } from "@/lib/fixtures/services/content";
import { getPath, startPath } from "@/lib/fixtures/services/paths";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonLines } from "@/components/shared/skeletons";

const PACES = [3, 5, 10, 15];

export function LearningPathDetail({ id }: { id: string }) {
  const { user } = useSession();
  const userId = user?.id ?? "";
  const queryClient = useQueryClient();
  const [hoursPerWeek, setHoursPerWeek] = React.useState(5);

  const query = useQuery({
    queryKey: ["path", id, userId],
    queryFn: () => getPath(id, userId),
    enabled: Boolean(userId),
    retry: false,
  });
  const learning = useQuery({
    queryKey: ["my-learning", userId],
    queryFn: () => listMyLearning(userId),
    enabled: Boolean(userId),
  });
  const start = useMutation({
    mutationFn: () => startPath(id, userId),
    onSuccess: (path) => {
      queryClient.setQueryData(["path", id, userId], path);
      toast.success(`Started ${path.title}.`);
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });

  if (query.isPending) {
    return (
      <PageContainer narrow className="py-12">
        <SkeletonLines count={6} />
      </PageContainer>
    );
  }

  const path = query.data;
  if (!path) {
    return (
      <PageContainer narrow className="py-12">
        <EmptyState
          icon={Layers}
          title="Learning path not found"
          description="This path does not exist or is no longer published."
          primaryAction={
            <Button variant="outline" asChild>
              <Link href="/learning-paths">Browse learning paths</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const statusByCourse = new Map(
    (learning.data ?? []).map(({ enrollment }) => [enrollment.course_id, enrollment.status]),
  );
  const next =
    path.courses.find((course) => statusByCourse.get(course.id) !== "completed") ?? path.courses[0];
  const weeks = Math.ceil(path.total_hours / hoursPerWeek);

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
          <p className="mt-3 whitespace-pre-line leading-relaxed text-muted-foreground">
            {path.description || path.summary}
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            {path.difficulty} · {path.category} · {path.role}
          </p>
          {path.skills.length > 0 ? (
            <ul aria-label="Skills" className="mt-4 flex flex-wrap gap-2">
              {path.skills.map((skill) => (
                <li key={skill}>
                  <Badge variant="outline">{skill}</Badge>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <Card className="w-full shrink-0 space-y-3 p-5 lg:w-80">
          <p className="text-sm font-semibold">
            {path.total_hours} hours · {path.course_count} courses
          </p>
          <label className="block text-sm text-muted-foreground">
            Your pace
            <select
              value={hoursPerWeek}
              onChange={(e) => setHoursPerWeek(Number(e.target.value))}
              className="mt-1 h-11 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground"
            >
              {PACES.map((hours) => (
                <option key={hours} value={hours}>
                  {hours} hours a week
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            About <span className="text-foreground">{weeks}</span> {weeks === 1 ? "week" : "weeks"}
          </p>
          {path.credential_title ? (
            <p className="text-sm text-muted-foreground">
              Credential: <span className="text-foreground">{path.credential_title}</span>
            </p>
          ) : null}
          {!path.started ? (
            <Button
              className="w-full"
              disabled={start.isPending || path.status !== "published"}
              onClick={() => start.mutate()}
            >
              Start path
            </Button>
          ) : next ? (
            <Button className="w-full" asChild>
              <Link href={`/courses/${next.id}`}>Continue path</Link>
            </Button>
          ) : null}
        </Card>
      </div>

      <h2 className="font-display text-h3 text-foreground">Courses</h2>
      <Card className="mt-3">
        <ol className="divide-y divide-border">
          {path.courses.map((course, index) => {
            const status = statusByCourse.get(course.id);
            return (
              <li
                key={course.id}
                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <h3 className="font-medium text-foreground">
                    {index + 1}. {course.title}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <span className="capitalize">{course.level}</span> · {course.estimated_hours}{" "}
                    hours
                    {status ? ` · ${status === "completed" ? "Completed" : "In progress"}` : ""}
                  </p>
                </div>
                <Button variant="outline" className="shrink-0" asChild>
                  <Link href={`/courses/${course.id}`} aria-label={`Open ${course.title}`}>
                    Open
                  </Link>
                </Button>
              </li>
            );
          })}
        </ol>
      </Card>
    </PageContainer>
  );
}
