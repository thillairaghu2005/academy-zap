/**
 * Studio data boundary: course authoring and lesson file upload.
 * `AUTH_MODE=backend` calls `/studio/*`; demo mode edits the in-browser fixtures.
 */
import {
  ApiError,
  confirmUploadFromApi,
  createStudioCourseFromApi,
  deleteStudioCourseFromApi,
  getStudioCourseFromApi,
  listStudioCoursesFromApi,
  publishStudioCourseFromApi,
  requestUploadFromApi,
  saveSyllabusFromApi,
  unpublishStudioCourseFromApi,
  updateStudioCourseFromApi,
} from "@/lib/api/client";
import { AUTH_MODE } from "@/lib/config";
import { quizProblem } from "@/lib/courses/quiz";
import type {
  Course,
  CourseInput,
  LessonMedia,
  SectionInput,
  UploadKind,
} from "@/lib/contracts/content";
import { MOCK_COURSES, deleteCourseById, upsertCourse } from "@/lib/fixtures/seed/courses";

const remote = AUTH_MODE === "backend";

function demoCourse(id: string): Course {
  const course = MOCK_COURSES.find((item) => item.id === id);
  if (!course) throw new ApiError(404, "Course was not found.");
  return course;
}

function demoDraft(id: string): Course {
  const course = demoCourse(id);
  if (course.status !== "draft") throw new ApiError(409, "Unpublish the course before editing it.");
  return course;
}

function save(course: Course): Course {
  const next = { ...course, updated_at: new Date().toISOString() };
  upsertCourse(next);
  return next;
}

/** Every course, newest first, including drafts. */
export async function listStudioCourses(): Promise<Course[]> {
  if (remote) return listStudioCoursesFromApi();
  return [...MOCK_COURSES].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export async function getStudioCourse(id: string): Promise<Course> {
  return remote ? getStudioCourseFromApi(id) : demoCourse(id);
}

/** `author` names the course owner in demo mode; the backend uses the signed-in user. */
export async function createStudioCourse(
  input: CourseInput,
  author: { id: string; display_name: string },
): Promise<Course> {
  if (remote) return createStudioCourseFromApi(input);
  const now = new Date().toISOString();
  return save({
    ...input,
    id: crypto.randomUUID(),
    status: "draft",
    format: input.format ?? undefined,
    career_track: input.career_track ?? undefined,
    instructor: { id: author.id, display_name: author.display_name, title: "" },
    rating: 0,
    review_count: 0,
    enrolled_count: 0,
    syllabus: [],
    created_at: now,
    updated_at: now,
  });
}

export async function updateStudioCourse(id: string, input: CourseInput): Promise<Course> {
  if (remote) return updateStudioCourseFromApi(id, input);
  return save({
    ...demoDraft(id),
    ...input,
    format: input.format ?? undefined,
    career_track: input.career_track ?? undefined,
  });
}

export async function saveSyllabus(id: string, sections: SectionInput[]): Promise<Course> {
  if (remote) return saveSyllabusFromApi(id, sections);
  const course = demoDraft(id);
  const known = new Map(course.syllabus.flatMap((section) => section.lessons).map((l) => [l.id, l]));
  return save({
    ...course,
    syllabus: sections.map((section, sectionIndex) => ({
      id: section.id ?? crypto.randomUUID(),
      title: section.title,
      position: sectionIndex + 1,
      lessons: section.lessons.map((lesson, lessonIndex) => {
        const before = lesson.id ? known.get(lesson.id) : undefined;
        return {
          id: before?.id ?? crypto.randomUUID(),
          title: lesson.title,
          kind: lesson.kind,
          position: lessonIndex + 1,
          isPreview: lesson.is_preview,
          preview_body: lesson.body,
          duration_seconds: lesson.kind === "video" ? (before?.duration_seconds ?? 0) : 0,
          has_video: before?.has_video,
          has_captions: before?.has_captions,
          quiz: lesson.kind === "quiz" ? lesson.quiz : null,
          transcript: lesson.kind === "video" ? lesson.transcript : null,
          chapters: lesson.kind === "video" ? lesson.chapters : null,
        };
      }),
    })),
  });
}

export async function publishStudioCourse(id: string): Promise<Course> {
  if (remote) return publishStudioCourseFromApi(id);
  const course = demoDraft(id);
  const lessons = course.syllabus.flatMap((section) => section.lessons);
  if (!lessons.length) throw new ApiError(422, "Add at least one lesson before publishing.");
  for (const lesson of lessons) {
    if (lesson.kind === "article" && !lesson.preview_body?.trim()) {
      throw new ApiError(422, `"${lesson.title}" has no text.`);
    }
    if (lesson.kind === "video" && !lesson.has_video) {
      throw new ApiError(422, `"${lesson.title}" has no video.`);
    }
    const problem = lesson.kind === "quiz" ? quizProblem(lesson.quiz) : null;
    if (problem) throw new ApiError(422, `"${lesson.title}": ${problem}.`);
  }
  return save({ ...course, status: "published" });
}

export async function unpublishStudioCourse(id: string): Promise<Course> {
  if (remote) return unpublishStudioCourseFromApi(id);
  return save({ ...demoCourse(id), status: "draft" });
}

export async function deleteStudioCourse(id: string): Promise<void> {
  if (remote) return deleteStudioCourseFromApi(id);
  demoDraft(id);
  deleteCourseById(id);
}

/** Seconds of video, read from the file in the browser. */
function videoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    const done = () => URL.revokeObjectURL(url);
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      done();
      resolve(Math.max(1, Math.round(video.duration)));
    };
    video.onerror = () => {
      done();
      reject(new ApiError(422, "This file could not be read as a video. Use MP4 (H.264/AAC)."));
    };
    video.src = url;
  });
}

/** fetch() cannot report upload progress, so this is XHR. */
export function postFile(
  url: string,
  fields: Record<string, string>,
  file: File,
  onProgress: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.append(name, value);
    form.append("file", file);
    const request = new XMLHttpRequest();
    const failed = () => reject(new ApiError(request.status, "The upload failed. Try again."));
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => (request.status < 300 ? resolve() : failed());
    request.onerror = failed;
    request.open("POST", url);
    request.send(form);
  });
}

/** Upload a video (MP4) or captions (WebVTT) file for a saved video lesson of a draft course. */
export async function uploadLessonFile(
  courseId: string,
  lessonId: string,
  kind: UploadKind,
  file: File,
  onProgress: (percent: number) => void,
): Promise<LessonMedia> {
  // Browsers often leave .vtt files untyped.
  const contentType = kind === "captions" ? "text/vtt" : file.type;
  if (kind === "video" && contentType !== "video/mp4") {
    throw new ApiError(422, "Videos must be MP4 files.");
  }
  const duration = kind === "video" ? await videoDuration(file) : undefined;

  if (remote) {
    const ticket = await requestUploadFromApi(lessonId, {
      kind,
      content_type: contentType,
      size_bytes: file.size,
    });
    await postFile(ticket.url, ticket.fields, file, onProgress);
    return confirmUploadFromApi(lessonId, { kind, key: ticket.key, duration_seconds: duration });
  }

  const course = demoDraft(courseId);
  const lesson = course.syllabus.flatMap((section) => section.lessons).find((l) => l.id === lessonId);
  if (!lesson) throw new ApiError(404, "Lesson was not found.");
  onProgress(100);
  if (kind === "video") {
    lesson.has_video = true;
    lesson.duration_seconds = duration ?? 0;
  } else {
    lesson.has_captions = true;
  }
  save(course);
  return {
    has_video: Boolean(lesson.has_video),
    has_captions: Boolean(lesson.has_captions),
    duration_seconds: lesson.duration_seconds,
  };
}
