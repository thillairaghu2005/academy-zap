/**
 * Learner data boundary: the FastAPI routes in backend mode, browser storage otherwise.
 * The backend takes the user from the token and ignores `userId`.
 */
import * as api from "@/lib/api/learner";
import { AUTH_MODE } from "@/lib/config";
import type { LessonNote, MarkKind, NoteInput, Saved } from "@/lib/contracts/learner";
import { MOCK_COURSES, MOCK_COURSES_BY_ID } from "@/lib/fixtures/seed/courses";
import {
  listBookmarkedCourseIds,
  toggleCourseBookmark,
} from "@/lib/fixtures/store/course-notes";
import { DEMO_STORAGE_KEYS, readDemoStorage, writeDemoStorage } from "@/lib/fixtures/store/storage";

const backend = AUTH_MODE === "backend";

interface DemoUser {
  lessons: string[];
  archived: string[];
  notes: LessonNote[];
}
type DemoState = Record<string, DemoUser>;

const readAll = () => readDemoStorage<DemoState>(DEMO_STORAGE_KEYS.learner, {});
const mine = (userId: string): DemoUser =>
  readAll()[userId] ?? { lessons: [], archived: [], notes: [] };
const write = (userId: string, user: DemoUser) =>
  writeDemoStorage(DEMO_STORAGE_KEYS.learner, { ...readAll(), [userId]: user });

function findLesson(lessonId: string) {
  for (const course of MOCK_COURSES) {
    const lesson = course.syllabus.flatMap((s) => s.lessons).find((l) => l.id === lessonId);
    if (lesson) return { course, lesson };
  }
  return null;
}

export async function getSaved(userId: string): Promise<Saved> {
  if (backend) return api.getSavedFromApi();
  const user = mine(userId);
  return {
    // Course bookmarks stay in their old store: the dashboard and profile read it.
    courses: listBookmarkedCourseIds().flatMap((id) => {
      const course = MOCK_COURSES_BY_ID.get(id);
      return course?.status === "published" ? [course] : [];
    }),
    lessons: user.lessons.flatMap((id) => {
      const found = findLesson(id);
      if (!found) return [];
      return [
        { id, title: found.lesson.title, course_id: found.course.id, course_title: found.course.title },
      ];
    }),
    archived_course_ids: user.archived,
  };
}

export async function setMark(
  userId: string,
  kind: MarkKind,
  id: string,
  on: boolean,
): Promise<void> {
  if (backend) return api.setMarkFromApi(kind, id, on);
  if (kind === "course") {
    if (listBookmarkedCourseIds().includes(id) !== on) toggleCourseBookmark(id);
    return;
  }
  const user = mine(userId);
  const key = kind === "lesson" ? "lessons" : "archived";
  const rest = user[key].filter((item) => item !== id);
  write(userId, { ...user, [key]: on ? [id, ...rest] : rest });
}

export async function listNotes(userId: string): Promise<LessonNote[]> {
  return backend ? api.listNotesFromApi() : mine(userId).notes;
}

export async function addNote(userId: string, input: NoteInput): Promise<LessonNote> {
  if (backend) return api.addNoteFromApi(input);
  const found = findLesson(input.lesson_id);
  const note: LessonNote = {
    ...input,
    id: crypto.randomUUID(),
    body: input.body.trim(),
    course_title: found?.course.title ?? "Unavailable course",
    lesson_title: found?.lesson.title ?? "Unavailable lesson",
    updated_at: new Date().toISOString(),
  };
  const user = mine(userId);
  write(userId, { ...user, notes: [note, ...user.notes] });
  return note;
}

export async function editNote(userId: string, id: string, body: string): Promise<void> {
  if (backend) {
    await api.editNoteFromApi(id, body);
    return;
  }
  const user = mine(userId);
  const updated_at = new Date().toISOString();
  write(userId, {
    ...user,
    notes: user.notes.map((n) => (n.id === id ? { ...n, body: body.trim(), updated_at } : n)),
  });
}

export async function deleteNote(userId: string, id: string): Promise<void> {
  if (backend) return api.deleteNoteFromApi(id);
  const user = mine(userId);
  write(userId, { ...user, notes: user.notes.filter((n) => n.id !== id) });
}
