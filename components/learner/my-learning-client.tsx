"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { LearnerPage, Loaded } from "@/components/learner/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiErrorMessage } from "@/lib/api/client";
import { listMyLearning, type MyLearningItem } from "@/lib/fixtures/services/content";
import { getSaved, setMark } from "@/lib/fixtures/services/learner";

export function MyLearningClient() {
  return (
    <LearnerPage
      title="My learning"
      description="Your courses and how far you are."
      action={
        <Button variant="outline" asChild>
          <Link href="/courses">Browse courses</Link>
        </Button>
      }
    >
      {(user) => <Courses userId={user.id} />}
    </LearnerPage>
  );
}

function Courses({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const learning = useQuery({
    queryKey: ["my-learning", userId],
    queryFn: () => listMyLearning(userId),
  });
  const saved = useQuery({ queryKey: ["saved", userId], queryFn: () => getSaved(userId) });
  const archive = useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => setMark(userId, "archived", id, on),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["saved", userId] }),
    onError: (error: Error) => toast.error(apiErrorMessage(error)),
  });

  const archived = new Set(saved.data?.archived_course_ids);
  const items = learning.data ?? [];
  const current = items.filter((i) => !archived.has(i.course.id));
  const tabs: { value: string; label: string; empty: string; items: MyLearningItem[] }[] = [
    {
      value: "progress",
      label: "In progress",
      empty: "No courses in progress.",
      items: current.filter((i) => i.enrollment.status !== "completed"),
    },
    {
      value: "finished",
      label: "Finished",
      empty: "No finished courses yet.",
      items: current.filter((i) => i.enrollment.status === "completed"),
    },
    {
      value: "archived",
      label: "Archived",
      empty: "Nothing archived. Archive a course to put it out of the way.",
      items: items.filter((i) => archived.has(i.course.id)),
    },
  ];

  return (
    <Loaded queries={[learning, saved]}>
      <Tabs defaultValue="progress" className="gap-5">
        <TabsList variant="line" className="justify-start">
          {tabs.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="flex-none px-4">
              {tab.label} ({tab.items.length})
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map((tab) => (
          <TabsContent key={tab.value} value={tab.value}>
            {tab.items.length === 0 ? (
              <p className="rounded-lg border border-border bg-card p-6 text-muted-foreground">
                {tab.empty}
              </p>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {tab.items.map(({ course, enrollment }) => {
                  const pct = Math.round(enrollment.progress_pct);
                  const isArchived = archived.has(course.id);
                  return (
                    <li key={course.id}>
                      <Card className="flex h-full flex-col gap-3 p-5">
                        <p className="text-xs text-muted-foreground">{course.category}</p>
                        <h2 className="break-words font-display text-lg font-semibold leading-snug">
                          {course.title}
                        </h2>
                        <div className="mt-auto space-y-1">
                          <p className="text-xs text-muted-foreground">{pct}% complete</p>
                          <Progress value={pct} aria-label={`Progress in ${course.title}`} />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" asChild>
                            <Link href={`/courses/${course.id}/learn`}>
                              {enrollment.status === "completed" ? "Review" : "Continue"}
                            </Link>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={archive.isPending}
                            onClick={() => archive.mutate({ id: course.id, on: !isArchived })}
                          >
                            {isArchived ? "Unarchive" : "Archive"}
                          </Button>
                        </div>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </Loaded>
  );
}
