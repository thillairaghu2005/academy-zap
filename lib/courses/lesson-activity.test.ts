import { describe, expect, it } from "vitest";

import { classifyLessonActivity } from "@/lib/courses/lesson-activity";

describe("classifyLessonActivity", () => {
  const base = { id: "l-1", duration_seconds: 600, position: 0, isPreview: false };

  it("classifies labs, assessments, quizzes, guides, and videos consistently", () => {
    expect(classifyLessonActivity({ ...base, title: "Hands-on Firewall Lab", kind: "article" }).type).toBe("lab");
    expect(classifyLessonActivity({ ...base, title: "Final Capstone Assessment", kind: "article" }).type).toBe("assessment");
    expect(classifyLessonActivity({ ...base, title: "Module 1 Knowledge Check", kind: "article" }).type).toBe("quiz");
    expect(classifyLessonActivity({ ...base, title: "OSI Model Guide", kind: "article" }).type).toBe("guide");
    expect(classifyLessonActivity({ ...base, title: "TCP Handshake Walkthrough", kind: "video" }).type).toBe("video");
  });
});
