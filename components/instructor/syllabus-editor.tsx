"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import type { CourseLesson, LessonKind, UploadKind } from "@/lib/contracts/content";
import { moved, type DraftLesson, type DraftSection } from "./draft";
import { Checkbox, Field, NativeSelect } from "./fields";
import { QuizEditor } from "./quiz-editor";

export type Upload = { file: File; percent: number; error?: string };
/** Keyed by `lessonId:kind`. */
export type Uploads = Record<string, Upload | undefined>;

interface Props {
  sections: DraftSection[];
  onChange: (sections: DraftSection[]) => void;
  /** Lessons as the server has them, by id. */
  saved: Map<string, CourseLesson>;
  uploads: Uploads;
  onUpload: (lessonId: string, kind: UploadKind, file: File) => void;
  readOnly: boolean;
}

const newKey = () => crypto.randomUUID();

export function SyllabusEditor({ sections, onChange, saved, uploads, onUpload, readOnly }: Props) {
  const [removing, setRemoving] = React.useState<{ title: string; apply: () => void } | null>(null);

  const setSection = (key: string, patch: Partial<DraftSection>) =>
    onChange(sections.map((s) => (s.key === key ? { ...s, ...patch } : s)));

  /** Unsaved items go at once; saved ones ask first. */
  const remove = (id: string | undefined, title: string, apply: () => void) =>
    id ? setRemoving({ title, apply }) : apply();

  const moveToSection = (lesson: DraftLesson, target: string) =>
    onChange(
      sections.map((s) => {
        const rest = s.lessons.filter((l) => l.key !== lesson.key);
        return { ...s, lessons: s.key === target ? [...rest, lesson] : rest };
      }),
    );

  return (
    <section aria-labelledby="syllabus-heading" className="flex flex-col gap-4">
      <h2 id="syllabus-heading" className="font-display text-h3">
        Syllabus
      </h2>
      {sections.length === 0 ? (
        <p className="text-muted-foreground">No sections yet. Add one, then add lessons to it.</p>
      ) : null}

      {sections.map((section, s) => {
        const name = section.title || `Section ${s + 1}`;
        return (
          <Card key={section.key} variant="outline" className="flex flex-col gap-3 bg-card p-4">
            <Field label={`Section ${s + 1} title`}>
              <Input
                required
                maxLength={200}
                value={section.title}
                onChange={(e) => setSection(section.key, { title: e.target.value })}
              />
            </Field>
            {readOnly ? null : (
              <div className="flex flex-wrap gap-2">
                <MoveButtons
                  name={`section ${name}`}
                  index={s}
                  count={sections.length}
                  onMove={(by) => onChange(moved(sections, s, by))}
                />
                <IconButton
                  label={`Remove section ${name}`}
                  onClick={() =>
                    remove(section.id, name, () => onChange(sections.filter((x) => x.key !== section.key)))
                  }
                >
                  <Trash2 />
                </IconButton>
              </div>
            )}

            <ol className="flex flex-col gap-3">
              {section.lessons.map((lesson, l) => {
                const label = lesson.title || `Lesson ${l + 1}`;
                const before = lesson.id ? saved.get(lesson.id) : undefined;
                const set = (patch: Partial<DraftLesson>) =>
                  setSection(section.key, {
                    lessons: section.lessons.map((x) => (x.key === lesson.key ? { ...x, ...patch } : x)),
                  });
                return (
                  <li key={lesson.key} className="flex flex-col gap-3 border-t border-border pt-3">
                    <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
                      <Field label={`Lesson ${l + 1} title`}>
                        <Input
                          required
                          maxLength={200}
                          value={lesson.title}
                          onChange={(e) => set({ title: e.target.value })}
                        />
                      </Field>
                      <Field label="Type">
                        <NativeSelect
                          value={lesson.kind}
                          onChange={(e) => set({ kind: e.target.value as LessonKind })}
                        >
                          <option value="article">Article</option>
                          <option value="video">Video</option>
                          <option value="quiz">Quiz</option>
                        </NativeSelect>
                      </Field>
                    </div>

                    {lesson.kind === "article" ? (
                      <>
                        <Field label="Article text">
                          <Textarea
                            className="min-h-32 resize-y font-normal"
                            maxLength={200_000}
                            value={lesson.body ?? ""}
                            onChange={(e) => set({ body: e.target.value })}
                          />
                        </Field>
                        {before?.has_video ? (
                          <p className="text-small text-destructive">Saving removes the uploaded video.</p>
                        ) : null}
                      </>
                    ) : lesson.kind === "quiz" ? (
                      <QuizEditor
                        name={label}
                        quiz={lesson.quiz ?? { shuffle: false, questions: [] }}
                        onChange={(quiz) => set({ quiz })}
                      />
                    ) : (
                      <>
                        {before?.kind !== "video" ? (
                          <p className="text-small text-muted-foreground">Save to upload the video.</p>
                        ) : (
                          (["video", "captions"] as const).map((kind) => (
                            <FileUpload
                              key={kind}
                              kind={kind}
                              lesson={before}
                              title={label}
                              upload={uploads[`${before.id}:${kind}`]}
                              onFile={(file) => onUpload(before.id, kind, file)}
                            />
                          ))
                        )}
                        <TranscriptFields
                          name={label}
                          transcript={lesson.transcript ?? ""}
                          chapters={lesson.chapters ?? ""}
                          onChange={set}
                        />
                      </>
                    )}

                    <Checkbox
                      label="Free preview"
                      checked={lesson.is_preview}
                      onChange={(e) => set({ is_preview: e.target.checked })}
                    />

                    {readOnly ? null : (
                      <div className="flex flex-wrap gap-2">
                        <MoveButtons
                          name={`lesson ${label}`}
                          index={l}
                          count={section.lessons.length}
                          onMove={(by) => setSection(section.key, { lessons: moved(section.lessons, l, by) })}
                        />
                        {sections.length > 1 ? (
                          <NativeSelect
                            className="!w-44 text-small"
                            aria-label={`Move lesson ${label} to another section`}
                            value=""
                            onChange={(e) => moveToSection(lesson, e.target.value)}
                          >
                            <option value="" disabled>
                              Move to…
                            </option>
                            {sections.map((other, o) =>
                              other.key === section.key ? null : (
                                <option key={other.key} value={other.key}>
                                  {other.title || `Section ${o + 1}`}
                                </option>
                              ),
                            )}
                          </NativeSelect>
                        ) : null}
                        <IconButton
                          label={`Remove lesson ${label}`}
                          onClick={() =>
                            remove(lesson.id, label, () =>
                              setSection(section.key, {
                                lessons: section.lessons.filter((x) => x.key !== lesson.key),
                              }),
                            )
                          }
                        >
                          <Trash2 />
                        </IconButton>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>

            {readOnly ? null : (
              <Button
                type="button"
                variant="outline"
                className="self-start"
                onClick={() =>
                  setSection(section.key, {
                    lessons: [
                      ...section.lessons,
                      { key: newKey(), title: "", kind: "article", is_preview: false, body: null },
                    ],
                  })
                }
              >
                <Plus />
                Add lesson
              </Button>
            )}
          </Card>
        );
      })}

      {readOnly ? null : (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => onChange([...sections, { key: newKey(), title: "", lessons: [] }])}
        >
          <Plus />
          Add section
        </Button>
      )}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Remove from the syllabus?"
        description={`"${removing?.title}" is deleted when you save, with its files and learner progress.`}
        confirmLabel="Remove"
        onConfirm={() => {
          removing?.apply();
          setRemoving(null);
        }}
      />
    </section>
  );
}

function TranscriptFields({
  name,
  transcript,
  chapters,
  onChange,
}: {
  name: string;
  transcript: string;
  chapters: string;
  onChange: (patch: { transcript?: string; chapters?: string }) => void;
}) {
  return (
    <>
      <Field label="Chapters (one per line: 0:00 Title)">
        <Textarea
          className="min-h-24 resize-y font-normal"
          maxLength={10_000}
          value={chapters}
          onChange={(e) => onChange({ chapters: e.target.value })}
        />
      </Field>
      <Field label="Transcript (0:00 text per line, or a .vtt or .srt file)">
        <Textarea
          className="max-h-80 min-h-32 resize-y font-normal"
          maxLength={200_000}
          value={transcript}
          onChange={(e) => onChange({ transcript: e.target.value })}
        />
      </Field>
      <input
        type="file"
        accept=".vtt,.srt,.txt,text/vtt,text/plain"
        aria-label={`Transcript file for ${name}`}
        className="min-h-11 w-full text-small file:mr-3 file:h-11 file:cursor-pointer file:rounded-md file:border file:border-border-strong file:bg-background file:px-4 file:font-medium"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onChange({ transcript: (await file.text()).slice(0, 200_000) });
        }}
      />
    </>
  );
}

function IconButton({ label, ...props }: { label: string } & React.ComponentProps<typeof Button>) {
  return <Button type="button" variant="outline" size="icon" aria-label={label} title={label} {...props} />;
}

/** aria-disabled, not disabled, so focus stays put when an item reaches an end. */
function MoveButtons(props: { name: string; index: number; count: number; onMove: (by: -1 | 1) => void }) {
  return (
    <>
      <IconButton
        label={`Move ${props.name} up`}
        aria-disabled={props.index === 0}
        className="aria-disabled:opacity-40"
        onClick={() => props.onMove(-1)}
      >
        <ArrowUp />
      </IconButton>
      <IconButton
        label={`Move ${props.name} down`}
        aria-disabled={props.index === props.count - 1}
        className="aria-disabled:opacity-40"
        onClick={() => props.onMove(1)}
      >
        <ArrowDown />
      </IconButton>
    </>
  );
}

function FileUpload({
  kind,
  lesson,
  title,
  upload,
  onFile,
}: {
  kind: UploadKind;
  lesson: CourseLesson;
  title: string;
  upload?: Upload;
  onFile: (file: File) => void;
}) {
  const noun = kind === "video" ? "Video" : "Captions";
  const has = kind === "video" ? lesson.has_video : lesson.has_captions;
  const busy = upload !== undefined && !upload.error;
  const seconds = lesson.duration_seconds;
  const length =
    kind === "video" && seconds ? `, ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : "";

  return (
    <div className="flex flex-col gap-2">
      <Field label={`${noun} (${kind === "video" ? "MP4" : "WebVTT, optional"})`}>
        <input
          type="file"
          accept={kind === "video" ? "video/mp4" : ".vtt,text/vtt"}
          aria-label={`${noun} file for ${title}`}
          disabled={busy}
          className="min-h-11 w-full text-small font-normal file:mr-3 file:h-11 file:cursor-pointer file:rounded-md file:border file:border-border-strong file:bg-background file:px-4 file:font-medium disabled:opacity-50"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // so the same file can be picked again
            if (file) onFile(file);
          }}
        />
      </Field>
      {busy ? (
        <>
          <Progress value={upload.percent} aria-label={`${noun} upload for ${title}`} />
          <p className="text-small text-muted-foreground" role="status">
            {upload.percent < 100 ? `Uploading ${upload.file.name}` : "Finishing…"}
          </p>
        </>
      ) : upload?.error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p className="min-w-0 text-small text-destructive [overflow-wrap:anywhere]">
            {upload.file.name}: {upload.error}
          </p>
          <Button type="button" variant="outline" onClick={() => onFile(upload.file)}>
            Retry
          </Button>
        </div>
      ) : (
        <p className="text-small text-muted-foreground" role="status">
          {has ? `${noun} uploaded${length}. Choosing a file replaces it.` : `No ${noun.toLowerCase()} yet.`}
        </p>
      )}
    </div>
  );
}
