import type { Onboarding } from "@/lib/contracts/account";
import type { CourseSummary } from "@/lib/contracts/content";

/** Best catalog match for the quiz answers: track first, then level, then format. */
export function recommendCourse(
  courses: CourseSummary[],
  answers: Onboarding,
): CourseSummary | undefined {
  const score = (course: CourseSummary) =>
    (course.career_track === answers.goal ? 4 : 0) +
    (course.level === answers.level ? 2 : 0) +
    ((course.format === "video") === (answers.format === "watch") ? 1 : 0);
  return courses.toSorted((a, b) => score(b) - score(a))[0];
}
