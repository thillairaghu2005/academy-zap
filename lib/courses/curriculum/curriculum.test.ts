import { describe, expect, it } from "vitest";

import { MOCK_COURSES } from "@/lib/fixtures/seed/courses";
import { getLessonContent } from "@/lib/courses/lesson-content";
import { getKnowledgeCheckQuestions, getLabScenario } from "@/lib/courses/skillbuild-helpers";

describe("Zapsters Academy curriculum completeness audit", () => {
  it("covers all 26 courses with non-empty lessons, 10-question quizzes, and lab scenarios", () => {
    expect(MOCK_COURSES.length).toBeGreaterThanOrEqual(26);

    for (const course of MOCK_COURSES) {
      expect(course.syllabus.length, `${course.title} sections`).toBeGreaterThanOrEqual(3);

      for (const section of course.syllabus) {
        expect(section.lessons.length, `${course.title} / ${section.title}`).toBeGreaterThanOrEqual(1);

        for (const lesson of section.lessons) {
          const isQuiz =
            lesson.title.startsWith("Quiz:") ||
            lesson.title.toLowerCase().includes("assessment");

          if (isQuiz) {
            const questions = getKnowledgeCheckQuestions(course, lesson);
            expect(questions, `${course.title} / ${lesson.title}`).toHaveLength(10);
            for (const q of questions) {
              expect(q.options).toHaveLength(4);
              expect(q.correctIndex).toBeGreaterThanOrEqual(0);
              expect(q.correctIndex).toBeLessThan(4);
              expect(q.explanation.length).toBeGreaterThan(15);
              expect(q.documentationRef.length).toBeGreaterThan(5);
            }
          } else {
            const content = getLessonContent(course.title, course.category, lesson.title, lesson.id);
            expect(content.body.length, `${course.title} / ${lesson.title}`).toBeGreaterThan(500);
            expect(content.bestPractice.title.length).toBeGreaterThan(5);
            expect(content.keyTakeaways.length).toBeGreaterThanOrEqual(3);

            if (lesson.title.toLowerCase().includes("lab:")) {
              const lab = getLabScenario(course, lesson);
              expect(lab.tasks.length).toBeGreaterThanOrEqual(2);
              expect(lab.cliSamples.length).toBeGreaterThanOrEqual(2);
            }
          }
        }
      }
    }
  });
});
