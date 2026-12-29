/** Editable form state for the course builder, and its conversion to the studio inputs. */
import type { Course, CourseInput, SectionInput } from "@/lib/contracts/content";

/** `key` is a stable React key; `id` is only set once the server has saved the item. */
export type DraftLesson = SectionInput["lessons"][number] & { key: string };
export type DraftSection = { id?: string; key: string; title: string; lessons: DraftLesson[] };

/** Price and hours stay strings while typing. */
export type DraftDetails = Omit<CourseInput, "price_cents" | "estimated_hours" | "format" | "career_track"> & {
  price: string;
  hours: string;
  format: NonNullable<CourseInput["format"]> | "";
  career_track: NonNullable<CourseInput["career_track"]> | "";
};

export function draftDetails(course?: Course): DraftDetails {
  return {
    title: course?.title ?? "",
    subtitle: course?.subtitle ?? "",
    description: course?.description ?? "",
    category: course?.category ?? "",
    level: course?.level ?? "beginner",
    language: course?.language ?? "English",
    price: String((course?.price_cents ?? 0) / 100),
    hours: String(course?.estimated_hours ?? 0),
    format: course?.format ?? "",
    career_track: course?.career_track ?? "",
    is_project_based: course?.is_project_based ?? false,
    certificate_included: course?.certificate_included ?? false,
  };
}

export function toCourseInput({ price, hours, format, career_track, ...rest }: DraftDetails): CourseInput {
  return {
    ...rest,
    price_cents: Math.round(Number(price) * 100),
    estimated_hours: Number(hours),
    format: format || null,
    career_track: career_track || null,
  };
}

/** `previous` keeps keys (and so focus and row state) across a save that assigns new ids. */
export function draftSections(course: Course, previous?: DraftSection[]): DraftSection[] {
  return course.syllabus.map((section, s) => ({
    id: section.id,
    key: previous?.[s]?.key ?? section.id,
    title: section.title,
    lessons: section.lessons.map((lesson, l) => ({
      id: lesson.id,
      key: previous?.[s]?.lessons[l]?.key ?? lesson.id,
      title: lesson.title,
      kind: lesson.kind,
      is_preview: lesson.isPreview,
      body: lesson.preview_body ?? null,
      quiz: lesson.quiz ?? null,
      transcript: lesson.transcript ?? null,
      chapters: lesson.chapters ?? null,
    })),
  }));
}

export function toSectionInputs(sections: DraftSection[]): SectionInput[] {
  return sections.map((section) => ({
    id: section.id,
    title: section.title,
    lessons: section.lessons.map(({ id, title, kind, is_preview, body, quiz, transcript, chapters }) => ({
      id,
      title,
      kind,
      is_preview,
      body: body || null,
      quiz: quiz ?? null,
      transcript: transcript || null,
      chapters: chapters || null,
    })),
  }));
}

/** Swap an item with its neighbour; out-of-range moves do nothing. */
export function moved<T>(items: T[], index: number, by: -1 | 1): T[] {
  const target = index + by;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}
