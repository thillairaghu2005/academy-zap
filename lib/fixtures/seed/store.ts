import type { Enrollment } from "@/lib/contracts/content";
import {
  DEMO_STORAGE_KEYS,
  readDemoStorage,
  writeDemoStorage,
} from "@/lib/fixtures/store/storage";
import {
  MOCK_COMPLETED_COURSE_ID,
  MOCK_ENROLLED_COURSE_ID,
  MOCK_FRESH_COURSE_ID,
} from "@/lib/fixtures/seed/courses";
import { MOCK_LEARNER } from "@/lib/fixtures/seed/users";

/**
 * In-memory mutable store for the frontend demo. State lives per page-load
 * (browser module instance) and resets on refresh unless a feature persists
 * it explicitly.
 */

/** Keyed `${userId}:${courseId}` so one learner can never read another's row. */
export const mockEnrollments = new Map<string, Enrollment>();

/** Keyed `${userId}:${courseId}` → set of completed lesson ids. */
export const mockCompletedLessons = new Map<string, Set<string>>();

// The demo learner's dashboard shows a spread of enrollment states: one in
// progress (resume position), one completed, and one fresh (0%). Progress is
// always derived from the completed-lesson sets below — the `progress_pct`
// fields in these snapshots are just the last demo-state writes.

mockEnrollments.set(`${MOCK_LEARNER.id}:${MOCK_ENROLLED_COURSE_ID}`, {
  course_id: MOCK_ENROLLED_COURSE_ID,
  user_id: MOCK_LEARNER.id,
  status: "active",
  // 3 of 10 lessons complete → derived 30%
  progress_pct: 30,
  last_lesson_id: "a1b2c3d4-0004",
  last_position_seconds: 214,
  enrolled_at: "2026-05-02T09:00:00Z",
  updated_at: "2026-07-30T18:42:00Z",
});

mockEnrollments.set(`${MOCK_LEARNER.id}:${MOCK_COMPLETED_COURSE_ID}`, {
  course_id: MOCK_COMPLETED_COURSE_ID,
  user_id: MOCK_LEARNER.id,
  status: "completed",
  progress_pct: 100,
  last_lesson_id: "f6a7b8c9-0006",
  last_position_seconds: 470,
  enrolled_at: "2026-03-10T09:00:00Z",
  updated_at: "2026-06-14T17:05:00Z",
});

mockEnrollments.set(`${MOCK_LEARNER.id}:${MOCK_FRESH_COURSE_ID}`, {
  course_id: MOCK_FRESH_COURSE_ID,
  user_id: MOCK_LEARNER.id,
  status: "active",
  progress_pct: 0,
  last_lesson_id: null,
  last_position_seconds: 0,
  enrolled_at: "2026-08-01T09:00:00Z",
  updated_at: "2026-08-01T09:00:00Z",
});

// Completed lessons per enrollment — the source of truth for progress.
mockCompletedLessons.set(`${MOCK_LEARNER.id}:${MOCK_ENROLLED_COURSE_ID}`, new Set([
  "a1b2c3d4-0001",
  "a1b2c3d4-0002",
  "a1b2c3d4-0003",
]));

mockCompletedLessons.set(`${MOCK_LEARNER.id}:${MOCK_COMPLETED_COURSE_ID}`, new Set([
  "f6a7b8c9-0001",
  "f6a7b8c9-0002",
  "f6a7b8c9-0003",
  "f6a7b8c9-0004",
  "f6a7b8c9-0005",
  "f6a7b8c9-0006",
]));

mockCompletedLessons.set(`${MOCK_LEARNER.id}:${MOCK_FRESH_COURSE_ID}`, new Set());

/* ------------------------------------------------------------------ */
/*  Progress persistence (demo state)                                  */
/*                                                                    */
/*  mockEnrollments / mockCompletedLessons are the in-memory "rows";   */
/*  the persisted snapshot in localStorage lets progress survive page  */
/*  loads. Hydration runs on the client only (SSR has no storage),     */
/*  merges over the seeded fixtures, and every write path in the       */
/*  content engine calls persistProgressStore().                       */
/* ------------------------------------------------------------------ */

interface ProgressSnapshot {
  enrollments: Record<string, Enrollment>;
  completedLessons: Record<string, string[]>;
}

function hydrateProgressStore(): void {
  if (typeof window === "undefined") return;
  const snapshot = readDemoStorage<ProgressSnapshot | null>(
    DEMO_STORAGE_KEYS.progress,
    null,
  );
  if (!snapshot || typeof snapshot !== "object") return;

  if (snapshot.enrollments && typeof snapshot.enrollments === "object") {
    for (const [key, enrollment] of Object.entries(snapshot.enrollments)) {
      if (enrollment && typeof enrollment === "object") {
        mockEnrollments.set(key, enrollment as Enrollment);
      }
    }
  }
  if (snapshot.completedLessons && typeof snapshot.completedLessons === "object") {
    for (const [key, ids] of Object.entries(snapshot.completedLessons)) {
      if (Array.isArray(ids)) mockCompletedLessons.set(key, new Set(ids));
    }
  }
}

/** Persist the mutable progress stores (called after every write). */
export function persistProgressStore(): void {
  if (typeof window === "undefined") return;
  const enrollments: Record<string, Enrollment> = {};
  for (const [key, enrollment] of mockEnrollments) {
    enrollments[key] = enrollment;
  }
  const completedLessons: Record<string, string[]> = {};
  for (const [key, ids] of mockCompletedLessons) {
    completedLessons[key] = [...ids];
  }
  writeDemoStorage<ProgressSnapshot>(DEMO_STORAGE_KEYS.progress, {
    enrollments,
    completedLessons,
  });
}

hydrateProgressStore();
