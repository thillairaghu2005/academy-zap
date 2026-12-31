import { createHash } from "node:crypto";
import { getLessonContent } from "@/lib/courses/lesson-content";
import { getCourseSkillBuildMeta } from "@/lib/courses/skillbuild-helpers";
import { formatMoney, formatTimeAgo } from "@/lib/format";
import { MOCK_COURSES } from "@/lib/fixtures/seed/courses";

const FIXED_NOW_MS = Date.UTC(2026, 11, 28, 12, 0, 0);

export function runCurriculumBenchmark(iterations = 15): {
  coursesProcessed: number;
  lessonsComposed: number;
  totalChars: number;
  digest: string;
} {
  const hash = createHash("sha256");
  let coursesProcessed = 0;
  let lessonsComposed = 0;
  let totalChars = 0;

  for (let round = 0; round < iterations; round++) {
    for (const course of MOCK_COURSES) {
      coursesProcessed += 1;
      const meta = getCourseSkillBuildMeta(course);
      const priceLabel = formatMoney(course.price_cents, "inr");
      const ageLabel = formatTimeAgo(course.created_at, { nowMs: FIXED_NOW_MS });

      hash.update(course.id);
      hash.update(meta.courseCode);
      hash.update(priceLabel);
      hash.update(ageLabel);
      totalChars += meta.courseCode.length + priceLabel.length + ageLabel.length;

      for (const section of course.syllabus) {
        for (const lesson of section.lessons) {
          lessonsComposed += 1;
          const payload = getLessonContent(
            course.title,
            course.category,
            lesson.title,
            lesson.id,
          );
          totalChars +=
            payload.body.length +
            payload.bestPractice.title.length +
            payload.bestPractice.description.length;
          hash.update(lesson.id);
          hash.update(String(payload.body.length));
        }
      }
    }
  }

  return {
    coursesProcessed,
    lessonsComposed,
    totalChars,
    digest: hash.digest("hex"),
  };
}

const isEntrypoint =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.endsWith("fast-bench.mts");

if (isEntrypoint) {
  const summary = runCurriculumBenchmark(15);
  console.log(JSON.stringify(summary));
}
