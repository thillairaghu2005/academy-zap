"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Bookmark } from "lucide-react";

import { LearnerPage, Loaded } from "@/components/learner/page";
import { SaveButton } from "@/components/learner/save-button";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getSaved } from "@/lib/fixtures/services/learner";
import { listBookmarkedLabIds } from "@/lib/fixtures/store/lab-bookmarks";
import { lessonHref } from "@/lib/learner-export";

export function SavedClient() {
  return (
    <LearnerPage title="Saved" description="Courses and lessons you bookmarked.">
      {(user) => <SavedList userId={user.id} />}
    </LearnerPage>
  );
}

function SavedList({ userId }: { userId: string }) {
  const saved = useQuery({ queryKey: ["saved", userId], queryFn: () => getSaved(userId) });
  // Lab bookmarks live in the browser only.
  const [labIds, setLabIds] = React.useState<string[]>([]);
  React.useEffect(() => {
    React.startTransition(() => setLabIds(listBookmarkedLabIds()));
  }, []);
  const courses = saved.data?.courses ?? [];
  const lessons = saved.data?.lessons ?? [];

  return (
    <Loaded queries={[saved]}>
      {!courses.length && !lessons.length && !labIds.length ? (
        <EmptyState
          icon={Bookmark}
          title="Nothing saved yet"
          description="Use Save on a course or lesson to find it here."
          primaryAction={
            <Button asChild>
              <Link href="/courses">Browse courses</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          {courses.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-h3">Courses</h2>
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {courses.map((course) => (
                  <li key={course.id}>
                    <Card className="flex h-full flex-col gap-2 p-5">
                      <p className="text-xs text-muted-foreground">
                        {course.category} · {course.level} · {course.estimated_hours}h
                      </p>
                      <h3 className="break-words font-display text-lg font-semibold leading-snug">
                        {course.title}
                      </h3>
                      <p className="line-clamp-2 text-sm text-muted-foreground">{course.subtitle}</p>
                      <div className="mt-auto flex flex-wrap gap-2 pt-2">
                        <Button asChild>
                          <Link href={`/courses/${course.id}`}>View course</Link>
                        </Button>
                        <SaveButton kind="course" id={course.id} />
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {lessons.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-h3">Lessons</h2>
              <ul className="space-y-2">
                {lessons.map((lesson) => (
                  <li
                    key={lesson.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4"
                  >
                    <Link
                      href={lessonHref(lesson.course_id, lesson.id)}
                      className="min-h-11 min-w-0 rounded-md focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="block break-words font-medium">{lesson.title}</span>
                      <span className="block text-sm text-muted-foreground">{lesson.course_title}</span>
                    </Link>
                    <SaveButton kind="lesson" id={lesson.id} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {labIds.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-h3">Labs</h2>
              <ul className="flex flex-wrap gap-2">
                {labIds.map((id) => (
                  <li key={id}>
                    <Button variant="outline" asChild>
                      <Link href={`/labs/${id}`}>Lab {id.slice(0, 8)}</Link>
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </Loaded>
  );
}
