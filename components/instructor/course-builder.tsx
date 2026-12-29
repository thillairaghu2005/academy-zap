"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { CourseStatusBadge } from "@/components/admin/status-badges";
import { useSession } from "@/components/providers/session-provider";
import { ErrorState } from "@/components/shared/error-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonLines } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiErrorMessage } from "@/lib/api/client";
import {
  COURSE_CATEGORIES,
  type Course,
  type CourseLevel,
  type UploadKind,
} from "@/lib/contracts/content";
import {
  createStudioCourse,
  deleteStudioCourse,
  getStudioCourse,
  publishStudioCourse,
  saveSyllabus,
  unpublishStudioCourse,
  updateStudioCourse,
  uploadLessonFile,
} from "@/lib/fixtures/services/studio";
import { courseHref, type StudioBase } from "./course-list";
import {
  draftDetails,
  draftSections,
  toCourseInput,
  toSectionInputs,
  type DraftDetails,
} from "./draft";
import { Checkbox, Field, NativeSelect } from "./fields";
import { SyllabusEditor, type Uploads } from "./syllabus-editor";

const LEVELS: CourseLevel[] = ["beginner", "intermediate", "advanced"];
const FORMATS = { video: "Video", interactive: "Interactive", lab: "Lab", project: "Project", judge: "Coding judge" };
const TRACKS = {
  cyber_security: "Cyber security",
  web_development: "Web development",
  ai_ml: "AI and ML",
  cloud: "Cloud",
  data_science: "Data science",
  game_dev: "Game development",
  interview_prep: "Interview prep",
};

const listHref = (base: StudioBase) => (base === "/admin/courses" ? base : "/instructor");

/** `courseId` omitted creates a new course. */
export function CourseBuilder({ base, courseId }: { base: StudioBase; courseId?: string }) {
  const query = useQuery({
    queryKey: ["studio-course", courseId],
    queryFn: () => getStudioCourse(courseId!),
    enabled: Boolean(courseId),
    // The builder copies this once, so never start from a cached copy.
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  if (!courseId) return <Builder base={base} />;
  if (query.data) return <Builder key={query.data.id} base={base} initial={query.data} />;
  return (
    <PageContainer narrow>
      {query.isError ? (
        <ErrorState
          title="Couldn't load this course"
          message={apiErrorMessage(query.error)}
          onRetry={() => query.refetch()}
        />
      ) : (
        <SkeletonLines count={8} />
      )}
    </PageContainer>
  );
}

/** Ask before a reload, tab close or in-app link drops work. Browser Back is not covered. */
function useLeaveGuard(active: boolean) {
  React.useEffect(() => {
    if (!active) return;
    const unload = (event: BeforeUnloadEvent) => event.preventDefault();
    // Capture phase on window runs before Next's Link handler.
    const click = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank" || link.getAttribute("href")?.startsWith("#")) return;
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (!window.confirm("You have unsaved changes. Leave anyway?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", unload);
    window.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener("click", click, true);
    };
  }, [active]);
}

function Builder({ base, initial }: { base: StudioBase; initial?: Course }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useSession();

  // `course` is what the server has; `details` and `sections` are the edits on top of it.
  const [course, setCourse] = React.useState(initial);
  const [details, setDetails] = React.useState(() => draftDetails(initial));
  const [sections, setSections] = React.useState(() => (initial ? draftSections(initial) : []));
  const [uploads, setUploads] = React.useState<Uploads>({});
  const [confirming, setConfirming] = React.useState<"unpublish" | "delete" | null>(null);

  // Anything not a draft is locked, as the studio service refuses it; Unpublish returns it to draft.
  const published = course !== undefined && course.status !== "draft";
  const detailsDirty = JSON.stringify(details) !== JSON.stringify(draftDetails(course));
  const syllabusDirty =
    course !== undefined &&
    JSON.stringify(toSectionInputs(sections)) !== JSON.stringify(toSectionInputs(draftSections(course)));
  const dirty = detailsDirty || syllabusDirty;
  const uploading = Object.values(uploads).some((u) => u && !u.error);
  useLeaveGuard(dirty || uploading);

  const savedLessons = new Map(course?.syllabus.flatMap((s) => s.lessons).map((l) => [l.id, l]));

  function changed(next: Course) {
    setCourse(next);
    queryClient.invalidateQueries({ queryKey: ["studio-courses"] });
    queryClient.invalidateQueries({ queryKey: ["course-detail", next.id] });
    queryClient.invalidateQueries({ queryKey: ["catalog"] });
  }

  const save = useMutation({
    mutationFn: async () => {
      if (!course) {
        const created = await createStudioCourse(toCourseInput(details), user!);
        changed(created);
        setDetails(draftDetails(created));
        router.replace(courseHref(base, created.id));
        return;
      }
      // Each half is applied as it lands, so a failed second call keeps its edits and only those.
      if (detailsDirty) {
        const next = await updateStudioCourse(course.id, toCourseInput(details));
        changed(next);
        setDetails(draftDetails(next));
      }
      if (syllabusDirty) {
        const next = await saveSyllabus(course.id, toSectionInputs(sections));
        changed(next);
        setSections(draftSections(next, sections));
      }
    },
    onSuccess: () => toast.success("Saved."),
  });

  const publish = useMutation({
    mutationFn: (to: "publish" | "unpublish") =>
      to === "publish" ? publishStudioCourse(course!.id) : unpublishStudioCourse(course!.id),
    onSuccess: (next) => {
      changed(next);
      setDetails(draftDetails(next));
      setSections(draftSections(next, sections));
      toast.success(next.status === "published" ? "Published." : "Moved back to draft.");
    },
    onSettled: () => setConfirming(null),
  });

  const remove = useMutation({
    mutationFn: () => deleteStudioCourse(course!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["studio-courses"] });
      toast.success("Course deleted.");
      router.push(listHref(base));
    },
    onSettled: () => setConfirming(null),
  });

  async function upload(lessonId: string, kind: UploadKind, file: File) {
    const key = `${lessonId}:${kind}`;
    const set = (value: Uploads[string]) => setUploads((all) => ({ ...all, [key]: value }));
    set({ file, percent: 0 });
    try {
      const media = await uploadLessonFile(course!.id, lessonId, kind, file, (percent) =>
        set({ file, percent }),
      );
      // Only the saved copy changes: unsaved edits are left alone.
      setCourse((current) =>
        current && {
          ...current,
          syllabus: current.syllabus.map((section) => ({
            ...section,
            lessons: section.lessons.map((l) => (l.id === lessonId ? { ...l, ...media } : l)),
          })),
        },
      );
      set(undefined);
    } catch (error) {
      set({ file, percent: 0, error: apiErrorMessage(error, "The upload failed. Try again.") });
    }
  }

  // A just-created course stays locked until the edit page replaces this one, or typing is lost.
  const redirecting = !initial && Boolean(course);
  const busy = redirecting || save.isPending || publish.isPending || remove.isPending;
  const failure = save.error ?? publish.error ?? remove.error;
  const resetErrors = () => {
    save.reset();
    publish.reset();
    remove.reset();
  };
  const set = (patch: Partial<DraftDetails>) => setDetails((d) => ({ ...d, ...patch }));

  return (
    <PageContainer narrow>
      <Button variant="ghost" asChild className="-ml-3 mb-4">
        <Link href={listHref(base)}>
          <ArrowLeft />
          All courses
        </Link>
      </Button>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 font-display text-h1 [overflow-wrap:anywhere]">
          {course?.title ?? "New course"}
        </h1>
        {course ? <CourseStatusBadge status={course.status} /> : null}
      </div>
      {published ? (
        <p className="mt-2 flex flex-wrap items-center gap-x-3 text-muted-foreground">
          Published courses are read-only. Unpublish to edit.
          <Link
            href={`/courses/${course.id}`}
            className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4"
          >
            View course
          </Link>
        </p>
      ) : null}

      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          resetErrors();
          save.mutate();
        }}
      >
        {/* Locked while saving too, so the server's reply cannot overwrite newer typing. */}
        <fieldset disabled={published || busy} className="flex min-w-0 flex-col gap-8">
          <Card variant="outline" className="flex flex-col gap-4 bg-card p-4 sm:p-6">
            <h2 className="font-display text-h3">Details</h2>
            <Field label="Title">
              <Input required minLength={3} maxLength={200} value={details.title} onChange={(e) => set({ title: e.target.value })} />
            </Field>
            <Field label="Subtitle">
              <Input maxLength={300} value={details.subtitle} onChange={(e) => set({ subtitle: e.target.value })} />
            </Field>
            <Field label="Description">
              <Textarea className="min-h-32 resize-y font-normal" maxLength={20_000} value={details.description} onChange={(e) => set({ description: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category">
                <NativeSelect required value={details.category} onChange={(e) => set({ category: e.target.value })}>
                  <option value="" disabled>
                    Choose one
                  </option>
                  {[...new Set([...COURSE_CATEGORIES, details.category])].filter(Boolean).map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Level">
                <NativeSelect className="capitalize" value={details.level} onChange={(e) => set({ level: e.target.value as CourseLevel })}>
                  {LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Language">
                <Input required minLength={2} maxLength={20} value={details.language} onChange={(e) => set({ language: e.target.value })} />
              </Field>
              <Field label="Price in ₹ (0 is free)">
                <Input required type="number" min={0} max={1_000_000} step="0.01" inputMode="decimal" value={details.price} onChange={(e) => set({ price: e.target.value })} />
              </Field>
              <Field label="Estimated hours">
                <Input required type="number" min={0} max={9999} step="any" inputMode="decimal" value={details.hours} onChange={(e) => set({ hours: e.target.value })} />
              </Field>
              <Field label="Format">
                <NativeSelect value={details.format} onChange={(e) => set({ format: e.target.value as DraftDetails["format"] })}>
                  <option value="">Not set</option>
                  {Object.entries(FORMATS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Career track">
                <NativeSelect value={details.career_track} onChange={(e) => set({ career_track: e.target.value as DraftDetails["career_track"] })}>
                  <option value="">Not set</option>
                  {Object.entries(TRACKS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
            <div className="flex flex-col">
              <Checkbox label="Includes a certificate" checked={details.certificate_included} onChange={(e) => set({ certificate_included: e.target.checked })} />
              <Checkbox label="Project based" checked={details.is_project_based} onChange={(e) => set({ is_project_based: e.target.checked })} />
            </div>
          </Card>

          {course ? (
            <SyllabusEditor
              sections={sections}
              onChange={setSections}
              saved={savedLessons}
              uploads={uploads}
              onUpload={upload}
              readOnly={published}
            />
          ) : (
            <p className="text-muted-foreground">Create the course to add sections and lessons.</p>
          )}
        </fieldset>

        <div className="sticky bottom-20 z-10 mt-6 flex flex-col gap-2 border-t border-border bg-background py-3 lg:bottom-0">
          {failure ? (
            <p role="alert" className="text-small text-destructive [overflow-wrap:anywhere]">
              {apiErrorMessage(failure)}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <p role="status" className="mr-auto text-small text-muted-foreground">
              {uploading ? "Uploading…" : dirty ? "Unsaved changes" : course ? "All changes saved" : ""}
            </p>
            {published ? (
              <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirming("unpublish")}>
                Unpublish
              </Button>
            ) : (
              <>
                {course && dirty ? (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      resetErrors();
                      setDetails(draftDetails(course));
                      // No key reuse here: keys are matched by position and could collide.
                      setSections(draftSections(course));
                    }}
                  >
                    Discard
                  </Button>
                ) : null}
                <Button type="submit" variant={course && !dirty ? "outline" : "default"} disabled={busy || uploading || (Boolean(course) && !dirty)}>
                  {save.isPending ? <LoaderCircle className="animate-spin" /> : null}
                  {course ? "Save" : "Create course"}
                </Button>
                {course ? (
                  <Button
                    type="button"
                    variant={dirty ? "outline" : "default"}
                    disabled={busy || dirty || uploading}
                    title={dirty ? "Save your changes first" : undefined}
                    onClick={() => {
                      resetErrors();
                      publish.mutate("publish");
                    }}
                  >
                    {publish.isPending ? <LoaderCircle className="animate-spin" /> : null}
                    Publish
                  </Button>
                ) : null}
              </>
            )}
          </div>
        </div>
      </form>

      {course && !published ? (
        <Button
          type="button"
          variant="ghost"
          className="mt-6 text-destructive hover:text-destructive"
          disabled={busy}
          onClick={() => setConfirming("delete")}
        >
          Delete course
        </Button>
      ) : null}

      <ConfirmDialog
        open={confirming === "unpublish"}
        onOpenChange={(open) => !open && setConfirming(null)}
        title="Unpublish this course?"
        description="Learners, including those enrolled, cannot see it until you publish it again. Progress is kept."
        confirmLabel="Unpublish"
        pending={publish.isPending}
        onConfirm={() => {
          resetErrors();
          publish.mutate("unpublish");
        }}
      />
      <ConfirmDialog
        open={confirming === "delete"}
        onOpenChange={(open) => !open && setConfirming(null)}
        title="Delete this course?"
        description="The draft and its lessons are removed for good. Courses with learners cannot be deleted."
        confirmLabel="Delete"
        pending={remove.isPending}
        onConfirm={() => {
          resetErrors();
          remove.mutate();
        }}
      />
    </PageContainer>
  );
}
