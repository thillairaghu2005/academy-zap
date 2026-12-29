/**
 * Learning path data boundary: the FastAPI routes in backend mode, browser storage otherwise.
 * Demo mode keeps the older `lib/data/learning-paths` store, which other pages still read,
 * and shows its course milestones as the path's courses.
 */
import { ApiError } from "@/lib/api/client";
import {
  deletePathInApi,
  getPathFromApi,
  listAdminPathsFromApi,
  listPathsFromApi,
  savePathInApi,
  setPathPublishedInApi,
  startPathFromApi,
} from "@/lib/api/paths";
import { AUTH_MODE } from "@/lib/config";
import type {
  CoursePath,
  LearningPath,
  PathInput,
  PathMilestone,
  PathSummary,
} from "@/lib/contracts/learning-path";
import {
  enrollInLearningPath,
  getLearningPath,
  listEnrolledPathIds,
  listLearningPaths,
  saveLearningPaths,
} from "@/lib/data/learning-paths";
import { MOCK_COURSES_BY_ID } from "@/lib/fixtures/seed/courses";

const backend = AUTH_MODE === "backend";

const courseIds = (path: LearningPath) =>
  path.stages
    .flatMap((stage) => stage.milestones)
    .filter((milestone) => milestone.kind === "course")
    .map((milestone) => milestone.targetId);

function view(path: LearningPath, userId: string, staff = false): CoursePath {
  const courses = courseIds(path).flatMap((id) => {
    const course = MOCK_COURSES_BY_ID.get(id);
    if (!course) return [];
    const { title, level, estimated_hours, status } = course;
    return [{ id, title, level, estimated_hours, published: status === "published" }];
  });
  const published = courses.filter((course) => course.published);
  return {
    id: path.id,
    title: path.title,
    role: path.role,
    summary: path.summary,
    category: path.category,
    difficulty: path.difficulty,
    skills: path.skills,
    description: path.description,
    credential_title: path.credentialTitle,
    status: path.status,
    courses: staff ? courses : published,
    course_count: published.length,
    total_hours: published.reduce((sum, course) => sum + course.estimated_hours, 0),
    started: listEnrolledPathIds(userId).includes(path.id),
  };
}

function demoPath(id: string): LearningPath {
  const path = getLearningPath(id);
  if (!path) throw new ApiError(404, "Learning path not found.");
  return path;
}

function replace(path: LearningPath): CoursePath {
  saveLearningPaths(listLearningPaths(true).map((p) => (p.id === path.id ? path : p)));
  return view(path, "", true);
}

export async function listPaths(): Promise<PathSummary[]> {
  return backend ? listPathsFromApi() : listLearningPaths(false).map((path) => view(path, ""));
}

export async function getPath(id: string, userId: string): Promise<CoursePath> {
  return backend ? getPathFromApi(id) : view(demoPath(id), userId);
}

export async function startPath(id: string, userId: string): Promise<CoursePath> {
  if (backend) return startPathFromApi(id);
  const path = demoPath(id);
  enrollInLearningPath(path.id, userId);
  return view(path, userId);
}

export async function listAdminPaths(): Promise<CoursePath[]> {
  return backend ? listAdminPathsFromApi() : listLearningPaths(true).map((p) => view(p, "", true));
}

export async function savePath(id: string | null, input: PathInput): Promise<CoursePath> {
  if (backend) return savePathInApi(id, input);
  const old = id ? demoPath(id) : null;
  const milestones: PathMilestone[] = input.course_ids.map((courseId) => ({
    id: courseId,
    title: MOCK_COURSES_BY_ID.get(courseId)?.title ?? "Course",
    description: "",
    kind: "course",
    targetId: courseId,
    durationLabel: `${MOCK_COURSES_BY_ID.get(courseId)?.estimated_hours ?? 0}h`,
    xpReward: 0,
    url: `/courses/${courseId}`,
  }));
  // Keep the seeded stages (labs and assessments) unless the courses changed.
  const sameCourses = old && courseIds(old).join() === input.course_ids.join();
  const path: LearningPath = {
    targetAudience: [],
    prerequisites: [],
    completionRequirements: [],
    capstoneProject: { title: "", description: "", deliverable: "" },
    ceus: 0,
    xpReward: 0,
    status: "draft",
    ...old,
    id: old?.id ?? `path-${Date.now()}`,
    slug: old?.slug ?? `path-${Date.now()}`,
    title: input.title,
    role: input.role,
    summary: input.summary,
    description: input.description,
    category: input.category,
    difficulty: input.difficulty,
    skills: input.skills,
    credentialTitle: input.credential_title,
    estimatedHours: input.course_ids.reduce(
      (sum, courseId) => sum + (MOCK_COURSES_BY_ID.get(courseId)?.estimated_hours ?? 0),
      0,
    ),
    stages: sameCourses
      ? old.stages
      : [{ stageNumber: 1, title: "Courses", subtitle: "", milestones }],
  };
  if (old) return replace(path);
  saveLearningPaths([...listLearningPaths(true), path]);
  return view(path, "", true);
}

export async function setPathPublished(id: string, published: boolean): Promise<CoursePath> {
  if (backend) return setPathPublishedInApi(id, published);
  const path = demoPath(id);
  if (published && courseIds(path).length === 0) {
    throw new ApiError(422, "A published path needs at least one course.");
  }
  return replace({ ...path, status: published ? "published" : "draft" });
}

export async function deletePath(id: string): Promise<void> {
  if (backend) return deletePathInApi(id);
  saveLearningPaths(listLearningPaths(true).filter((path) => path.id !== id));
}
