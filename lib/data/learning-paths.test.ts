import { afterEach, describe, expect, it, vi } from "vitest";

import {
  computePathProgress,
  enrollInLearningPath,
  getLearningPath,
  listCategories,
  listEarnedCertificates,
  listLearningPaths,
  recordEarnedCertificate,
} from "@/lib/data/learning-paths";
import { MOCK_COURSES_BY_ID } from "@/lib/fixtures/seed/courses";
import { MOCK_LABS_BY_ID } from "@/lib/fixtures/seed/labs";
import { MOCK_ASSESSMENTS_BY_ID } from "@/lib/fixtures/seed/assessment";
import { MOCK_PROBLEMS_BY_ID } from "@/lib/fixtures/seed/judge";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("learning paths & categories data layer", () => {
  it("provides scalable technology categories across core domains", () => {
    const categories = listCategories();
    const names = categories.map((c) => c.name);
    expect(names).toContain("AI & ML");
    expect(names).toContain("Cybersecurity");
    expect(names).toContain("Cloud Computing");
    expect(names).toContain("Web Development");
    expect(names).toContain("DevOps & Infrastructure");
  });

  it("links every milestone in published learning paths to a real course, lab, assessment, or problem", () => {
    const paths = listLearningPaths(false);
    expect(paths.length).toBeGreaterThanOrEqual(6);

    for (const path of paths) {
      expect(getLearningPath(path.id)?.id).toBe(path.id);
      for (const stage of path.stages) {
        for (const m of stage.milestones) {
          if (m.kind === "course") {
            expect(MOCK_COURSES_BY_ID.has(m.targetId)).toBe(true);
          } else if (m.kind === "lab") {
            expect(MOCK_LABS_BY_ID.has(m.targetId)).toBe(true);
          } else if (m.kind === "assessment") {
            expect(MOCK_ASSESSMENTS_BY_ID.has(m.targetId)).toBe(true);
          } else if (m.kind === "challenge") {
            expect(MOCK_PROBLEMS_BY_ID.has(m.targetId)).toBe(true);
          }
        }
      }
    }
  });

  it("computes real progress from enrollments, lab completions, and passed assessments", () => {
    const path = getLearningPath("path-cybersecurity-pro");
    expect(path).toBeDefined();
    if (!path) return;

    const empty = computePathProgress(path, "u1", [], [], [], new Set());
    expect(empty.completedCount).toBe(0);
    expect(empty.progressPct).toBe(0);
    expect(empty.status).toBe("not-started");

    const withCourse = computePathProgress(
      path,
      "u1",
      [
        {
          course_id: "d4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a",
          user_id: "u1",
          status: "completed",
          progress_pct: 100,
          last_lesson_id: null,
          last_position_seconds: 0,
          enrolled_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-02T00:00:00Z",
        },
      ],
      [],
      [],
      new Set(),
    );
    expect(withCourse.completedCount).toBe(1);
    expect(withCourse.status).toBe("in-progress");
    expect(withCourse.progressPct).toBeGreaterThan(0);
  });

  it("persists path enrollments and issued certificates in storage", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
      dispatchEvent: () => true,
    });

    const enrolled = enrollInLearningPath("path-ai-ml", "learner-1");
    expect(enrolled).toContain("path-ai-ml");

    recordEarnedCertificate({
      credentialId: "cred-test-01",
      userId: "learner-1",
      learnerName: "Test Learner",
      courseId: "c1",
      courseTitle: "Test Course",
      category: "AI & ML",
      completedAt: "2026-12-01T00:00:00Z",
      ceus: 1.0,
      verificationUrl: "/rank/verify/cred-test-01",
    });

    const certs = listEarnedCertificates("learner-1");
    expect(certs).toHaveLength(1);
    expect(certs[0]?.credentialId).toBe("cred-test-01");
  });
});
