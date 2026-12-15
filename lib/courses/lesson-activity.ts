import type { CourseLesson } from "@/lib/contracts/content";

export type LessonActivityKind = "lab" | "assessment" | "quiz" | "guide" | "video";

export interface LessonActivityMeta {
  type: LessonActivityKind;
  shortLabel: string;
  detailLabel: string;
  badgeClass: string;
}

/** Classifies a course lesson by title heuristics and media kind. */
export function classifyLessonActivity(lesson: CourseLesson): LessonActivityMeta {
  const title = lesson.title.toLowerCase();
  if (title.includes("lab") || title.includes("hands-on")) {
    return {
      type: "lab",
      shortLabel: "Hands-on Lab",
      detailLabel: "Hands-on Builder Lab",
      badgeClass: "border-border bg-secondary text-foreground",
    };
  }
  if (title.includes("assessment") || title.includes("capstone") || title.includes("final")) {
    return {
      type: "assessment",
      shortLabel: "Final Assessment",
      detailLabel: "Graded Final Assessment (10 Questions)",
      badgeClass: "border-border bg-secondary text-foreground font-bold",
    };
  }
  if (title.includes("quiz") || title.includes("knowledge check")) {
    return {
      type: "quiz",
      shortLabel: "Knowledge Check",
      detailLabel: "Module Quiz (10 Questions)",
      badgeClass: "border-border bg-secondary text-foreground",
    };
  }
  if (lesson.kind === "article") {
    return {
      type: "guide",
      shortLabel: "Interactive Guide",
      detailLabel: "Interactive Concept Guide",
      badgeClass: "border-border bg-surface-2 text-foreground",
    };
  }
  return {
    type: "video",
    shortLabel: "Digital Lecture",
    detailLabel: "Multimedia Lecture",
    badgeClass: "border-border bg-surface-2 text-foreground",
  };
}
