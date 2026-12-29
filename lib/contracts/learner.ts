/** Learner pages: saved items and notes. Mirror of `platform_core/contracts/learner.py`. */
import { z } from "zod";

const text = z.string();

export const savedSchema = z.object({
  courses: z.array(
    z.object({
      id: text,
      title: text,
      subtitle: text,
      category: text,
      level: text,
      estimated_hours: z.number(),
    }),
  ),
  lessons: z.array(z.object({ id: text, title: text, course_id: text, course_title: text })),
  archived_course_ids: z.array(text),
});

export const noteSchema = z.object({
  id: text,
  course_id: text,
  lesson_id: text,
  course_title: text,
  lesson_title: text,
  body: text,
  position_seconds: z.number().nullable(),
  updated_at: text,
});

export const searchHitsSchema = z.array(
  z.object({
    id: text,
    kind: z.enum(["course", "lesson", "problem"]),
    title: text,
    meta: text,
    href: text,
  }),
);

export type MarkKind = "course" | "lesson" | "archived";
export type Saved = z.infer<typeof savedSchema>;
export type LessonNote = z.infer<typeof noteSchema>;

export interface NoteInput {
  course_id: string;
  lesson_id: string;
  body: string;
  position_seconds: number | null;
}

export const NOTE_MAX = 10_000;
