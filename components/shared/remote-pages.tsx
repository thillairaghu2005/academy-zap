"use client";

/**
 * Backend-mode bodies of the login-only detail pages. The server cannot fetch
 * them: the access token lives only in the browser's memory.
 */

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpenText, SearchX } from "lucide-react";

import { CourseDetailClient } from "@/components/courses/course-detail-client";
import { PlayerClient } from "@/components/courses/player-client";
import { useSession } from "@/components/providers/session-provider";
import { ContestClient } from "@/components/judge/contest-client";
import { ProblemDetailClient } from "@/components/judge/problem-detail-client";
import { LabDetailClient } from "@/components/lab/lab-detail-client";
import { NotebookClient } from "@/components/lab/notebook-client";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { isUnpaid, LockedState } from "@/components/shared/locked-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonLines } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { ApiError, apiErrorMessage } from "@/lib/api/client";
import { getProblem } from "@/lib/data/judge-facade";
import { getLab } from "@/lib/data/lab-facade";
import { getCourse, getCourseProgress } from "@/lib/fixtures/services/content";

function Loaded<T>({
  queryKey,
  load,
  children,
}: {
  queryKey: string[];
  load: () => Promise<T>;
  children: (data: T) => React.ReactNode;
}) {
  const query = useQuery({ queryKey, queryFn: load });

  // Checked before cached data, so a revoked purchase locks the page on refetch.
  if (isUnpaid(query.error)) {
    return <PageContainer narrow><LockedState /></PageContainer>;
  }
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError) {
    const missing = query.error instanceof ApiError && [404, 422].includes(query.error.status);
    return (
      <PageContainer narrow>
        {missing ? (
          <EmptyState icon={SearchX} title="Not found" description="It may have been removed, or the address is wrong." />
        ) : (
          <ErrorState message={apiErrorMessage(query.error)} onRetry={() => query.refetch()} />
        )}
      </PageContainer>
    );
  }
  return <PageContainer><SkeletonLines count={6} className="max-w-xl" /></PageContainer>;
}

function Trail({ items }: { items: { label: string; href?: string }[] }) {
  return <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8"><Breadcrumbs items={items} /></div>;
}

export function RemoteCourse({ id, previewMode }: { id: string; previewMode: boolean }) {
  return (
    <Loaded queryKey={["course-detail", id]} load={() => getCourse(id)}>
      {(course) => (
        <>
          <Trail items={[{ label: "Courses", href: "/courses" }, { label: course.title }]} />
          <CourseDetailClient course={course} previewMode={previewMode} />
        </>
      )}
    </Loaded>
  );
}

export function RemoteCoursePlayer({ id }: { id: string }) {
  const { user, isInstructor } = useSession();
  return (
    <Loaded
      queryKey={["course-player", id, user?.id ?? ""]}
      load={async () => ({ course: await getCourse(id), progress: await getCourseProgress(id, user?.id) })}
    >
      {({ course, progress }) =>
        // A paid course with no enrollment has nothing this learner may play; staff review freely.
        course.price_cents > 0 && !progress.enrollment && !isInstructor ? (
          <PageContainer narrow><LockedState /></PageContainer>
        ) : (
          <PlayerClient course={course} />
        )
      }
    </Loaded>
  );
}

export function RemoteLab({ id }: { id: string }) {
  return (
    <Loaded queryKey={["lab", id]} load={() => getLab(id)}>
      {(lab) => (
        <>
          <Trail items={[{ label: "Labs", href: "/labs" }, { label: lab.title }]} />
          <LabDetailClient labId={id} initialLab={lab} />
        </>
      )}
    </Loaded>
  );
}

export function RemoteNotebook({ id }: { id: string }) {
  return (
    <Loaded queryKey={["lab", id]} load={() => getLab(id)}>
      {(lab) =>
        lab.notebook ? (
          <NotebookClient labId={lab.slug} initialLab={lab} />
        ) : (
          <PageContainer narrow>
            <EmptyState
              icon={BookOpenText}
              title="This lab has no notebook"
              description="This lab runs in a terminal session instead. Start it from the lab page."
              action={<Button asChild><Link href={`/labs/${lab.id}`}>Open lab</Link></Button>}
            />
          </PageContainer>
        )
      }
    </Loaded>
  );
}

export function RemoteProblem({ id }: { id: string }) {
  return (
    <Loaded queryKey={["judge-problem", id]} load={() => getProblem(id)}>
      {(problem) => (
        <>
          <Trail items={[{ label: "Judge", href: "/judge" }, { label: problem.title }]} />
          <ProblemDetailClient problemId={id} initialProblem={problem} />
        </>
      )}
    </Loaded>
  );
}

export function RemoteContest({ id }: { id: string }) {
  return (
    <Loaded queryKey={["judge-problem", id]} load={() => getProblem(id)}>
      {(problem) => <ContestClient problemId={problem.id} initialProblem={problem} />}
    </Loaded>
  );
}
