"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, LoaderCircle, PlayCircle, SearchX, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Markdown } from "@/components/courses/player-markdown";
import { Quiz } from "@/components/courses/quiz";
import { TranscriptPanel } from "@/components/courses/transcript-panel";
import { VideoPlayer } from "@/components/courses/video-player";
import { usePreferences } from "@/components/providers/preferences-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { isUnpaid, LockedState } from "@/components/shared/locked-state";
import { Button } from "@/components/ui/button";
import { ApiError, apiErrorMessage } from "@/lib/api/client";
import type { Course, CourseLesson } from "@/lib/contracts/content";
import { resumePosition } from "@/lib/courses/playback";
import { enroll, getLessonContent, getPlaybackManifest, submitQuiz } from "@/lib/fixtures/services/content";

interface LessonViewProps {
  course: Course;
  lesson: CourseLesson;
  userId: string;
  enrolled: boolean;
  /** Saved position of this lesson, 0 if it is not the last one watched. */
  savedSeconds: number;
  onPosition: (seconds: number) => void;
}

/** A real (backend) lesson: the authored article or the uploaded video, nothing generated. */
export function LessonView(props: LessonViewProps) {
  if (props.lesson.kind === "quiz") return <QuizLesson {...props} />;
  return props.lesson.kind === "video" ? <VideoLesson {...props} /> : <ArticleLesson {...props} />;
}

export function LessonSkeleton() {
  return (
    <div role="status" aria-label="Loading lesson" className="flex aspect-video w-full items-center justify-center rounded-lg border border-border bg-card">
      <LoaderCircle className="size-6 animate-spin text-muted-foreground motion-reduce:animate-none" aria-hidden="true" />
    </div>
  );
}

function useEnroll(courseId: string, userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => enroll(courseId, userId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["course-progress", courseId, userId] }),
    onError: (error: Error) => {
      if (!isUnpaid(error)) toast.error(apiErrorMessage(error));
    },
  });
}

/** 403, 404 and everything else, for a lesson that could not be loaded. */
function Unavailable({ error, onRetry, course, userId, enrolled }: LessonViewProps & { error: Error; onRetry: () => void }) {
  const enrolment = useEnroll(course.id, userId);

  if (isUnpaid(error)) {
    if (enrolled || isUnpaid(enrolment.error)) return <LockedState />;
    return (
      <EmptyState
        icon={UserPlus}
        title="You are not enrolled"
        description="Enroll in this course to open its lessons."
        action={
          <Button onClick={() => enrolment.mutate()} disabled={enrolment.isPending}>
            Enroll
          </Button>
        }
      />
    );
  }
  if (error instanceof ApiError && error.status === 404) {
    return <EmptyState icon={SearchX} title="Lesson not available" description="It may have been removed or unpublished." />;
  }
  return <ErrorState title="Could not load this lesson" message={apiErrorMessage(error, "Check your connection and try again.")} onRetry={onRetry} />;
}

/** Preview lessons and staff can read without enrolling; say that nothing is saved. */
function NotEnrolledNotice({ course, userId }: LessonViewProps) {
  const enrolment = useEnroll(course.id, userId);
  if (isUnpaid(enrolment.error)) return <LockedState />;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4">
      <p className="text-sm text-muted-foreground">You are not enrolled, so your progress is not saved.</p>
      <Button variant="outline" onClick={() => enrolment.mutate()} disabled={enrolment.isPending}>
        Enroll
      </Button>
    </div>
  );
}

function useLessonContent({ lesson, userId, enrolled }: LessonViewProps) {
  return useQuery({
    queryKey: ["lesson-content", lesson.id, userId, enrolled],
    queryFn: () => getLessonContent(lesson.id, userId),
    // A refetch reshuffles a quiz under the learner's hands.
    staleTime: lesson.kind === "quiz" ? Infinity : 0,
  });
}

function QuizLesson(props: LessonViewProps) {
  const { course, lesson, userId, enrolled } = props;
  const queryClient = useQueryClient();
  const { data, error, refetch } = useLessonContent(props);

  if (error && (!data || isUnpaid(error))) return <Unavailable {...props} error={error} onRetry={() => void refetch()} />;
  if (!data) return <LessonSkeleton />;
  if (!data.quiz) {
    return <EmptyState icon={FileText} title="No questions yet" description="This quiz has not been written." />;
  }
  return (
    <>
      {!enrolled && <NotEnrolledNotice {...props} />}
      <h1 className="break-words font-display text-2xl font-bold text-foreground">{lesson.title}</h1>
      <Quiz
        quiz={data.quiz}
        onSubmit={async (answers) => {
          const result = await submitQuiz(lesson.id, userId, answers);
          if (result.passed) {
            await queryClient.invalidateQueries({ queryKey: ["course-progress", course.id, userId] });
          }
          return result;
        }}
        onRetry={() => void refetch()}
      />
    </>
  );
}

function ArticleLesson(props: LessonViewProps) {
  const { lesson, enrolled, onPosition } = props;
  const { data, error, refetch } = useLessonContent(props);

  // Cached text stays on screen through a failed refetch, but not through a revoked purchase.
  if (error && (!data || isUnpaid(error))) return <Unavailable {...props} error={error} onRetry={() => void refetch()} />;
  if (!data) return <LessonSkeleton />;
  if (!data.body?.trim()) {
    return <EmptyState icon={FileText} title="No text yet" description="This article has not been written." />;
  }

  return (
    <>
      {!enrolled && <NotEnrolledNotice {...props} />}
      <article className="space-y-6 rounded-lg border border-border bg-card p-6 sm:p-10">
        <h1 className="break-words font-display text-2xl font-bold text-foreground sm:text-3xl">{lesson.title}</h1>
        <Markdown>{data.body}</Markdown>
        {/* An article has no duration: position 1 completes it. */}
        <EndOfText onSeen={() => onPosition(1)} />
      </article>
    </>
  );
}

function EndOfText({ onSeen }: { onSeen: () => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const onSeenRef = React.useRef(onSeen);
  React.useEffect(() => {
    onSeenRef.current = onSeen;
  });
  React.useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onSeenRef.current();
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className="h-px" aria-hidden="true" />;
}

function VideoLesson(props: LessonViewProps) {
  const { lesson, userId, enrolled, savedSeconds, onPosition } = props;
  const { data, error, dataUpdatedAt, refetch } = useQuery({
    queryKey: ["lesson-manifest", lesson.id, userId, enrolled],
    queryFn: () => getPlaybackManifest(lesson.id, userId),
    enabled: Boolean(lesson.has_video),
    // A new URL reloads the player, so fetch one only when asked. Never reuse an old one.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const { preferences, isLoading: preferencesLoading } = usePreferences();
  const refreshedAt = React.useRef(0);
  const [failed, setFailed] = React.useState(false);
  const [seek, setSeek] = React.useState<{ seconds: number } | null>(null);
  const content = useLessonContent(props);

  if (!lesson.has_video) {
    return <EmptyState icon={PlayCircle} title="No video yet" description="The video for this lesson has not been uploaded." />;
  }
  if (error && (!data || isUnpaid(error))) return <Unavailable {...props} error={error} onRetry={() => void refetch()} />;
  if (!data || preferencesLoading) return <LessonSkeleton />;

  const retry = () => {
    setFailed(false);
    void refetch();
  };
  // Most playback errors are an expired URL: get a new one. A second failure soon after is not.
  const onError = () => {
    if (Date.now() - refreshedAt.current < 30_000) return setFailed(true);
    refreshedAt.current = Date.now();
    retry();
  };

  return (
    <>
      {!enrolled && <NotEnrolledNotice {...props} />}
      <h1 className="break-words font-display text-2xl font-bold text-foreground">{lesson.title}</h1>
      <VideoPlayer
        src={data.manifest_url}
        version={dataUpdatedAt}
        captionsUrl={data.captions_url}
        startSeconds={resumePosition(savedSeconds, lesson.duration_seconds)}
        durationSeconds={lesson.duration_seconds}
        speed={preferences.playback_speed}
        captionsOn={preferences.captions}
        onPosition={onPosition}
        onError={onError}
        seek={seek}
      />
      {(failed || error) && (
        <ErrorState title="The video stopped loading" message="Check your connection and try again. Your place is kept." onRetry={retry} />
      )}
      <TranscriptPanel
        transcript={content.data?.transcript}
        chapters={content.data?.chapters}
        onSeek={(seconds) => setSeek({ seconds })}
      />
    </>
  );
}
