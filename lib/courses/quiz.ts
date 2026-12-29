/** Demo-mode grading. The real rules are the server's: backend/content/services/quiz.py. */
import type { Quiz, QuizResult, QuizView } from "@/lib/contracts/content";

export const QUIZ_PASS_PCT = 80;

/** Why a quiz cannot be published, or null. */
export function quizProblem(quiz: Quiz | null | undefined): string | null {
  if (!quiz?.questions.length) return "the quiz has no questions";
  for (const [i, question] of quiz.questions.entries()) {
    const right = question.options.filter((o) => o.correct).length;
    if (!question.prompt.trim()) return `question ${i + 1} has no text`;
    if (question.options.length < 2 || question.options.some((o) => !o.text.trim())) {
      return `question ${i + 1} needs at least two filled-in answers`;
    }
    if (!right || (!question.multiple && right !== 1)) {
      return `question ${i + 1} has the wrong number of correct answers`;
    }
  }
  return null;
}

function shuffled<T>(items: T[]): T[] {
  return items
    .map((item) => ({ item, at: Math.random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);
}

export function quizView(quiz: Quiz): QuizView {
  const mix = <T,>(items: T[]) => (quiz.shuffle ? shuffled(items) : items);
  return {
    pass_pct: QUIZ_PASS_PCT,
    questions: mix(
      quiz.questions.map((q, id) => ({
        id,
        prompt: q.prompt,
        multiple: q.multiple,
        options: mix(q.options.map((o, optionId) => ({ id: optionId, text: o.text }))),
      })),
    ),
  };
}

export function gradeQuiz(quiz: Quiz, answers: number[][]): QuizResult {
  const right = quiz.questions.map((q, i) => {
    const chosen = new Set(answers[i]);
    return q.options.every((o, j) => o.correct === chosen.has(j));
  });
  const score = Math.floor((100 * right.filter(Boolean).length) / right.length);
  const passed = score >= QUIZ_PASS_PCT;
  return {
    passed,
    score_pct: score,
    questions: quiz.questions.map((q, i) => ({
      id: i,
      correct: right[i]!,
      options: q.options
        .map((o, id) => ({ id, correct: o.correct, explanation: o.explanation }))
        .filter((o) => passed || answers[i]?.includes(o.id)),
    })),
  };
}
