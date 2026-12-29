import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import { apiGradeResultSchema } from "@/lib/api/contracts";
import type {
  AdminAssessment,
  AssessmentInput,
  AssessmentSubmission,
  AttemptResult,
  GradeResult,
  PendingReview,
} from "@/lib/contracts/assessment";

const type = z.enum(["mcq", "short_answer", "code"]);
const difficulty = z.enum(["easy", "medium", "hard"]);

const resultSchema = z.object({
  attempt_id: z.string(),
  assessment_id: z.string(),
  title: z.string(),
  status: z.enum(["in_progress", "pending", "submitted", "expired", "abandoned"]),
  attempt_number: z.number(),
  attempts_used: z.number(),
  attempts_allowed: z.number(),
  passing_percent: z.number(),
  score: z.number(),
  total_score: z.number(),
  passed: z.boolean(),
  domains: z.array(
    z.object({ domain: z.string(), score: z.number(), total: z.number(), pending: z.number() }),
  ),
  questions: z.array(
    z.object({
      question_id: z.string(),
      type,
      prompt: z.string(),
      domain: z.string(),
      your_answer: z.string(),
      correct: z.boolean().nullable(),
      score: z.number(),
      points: z.number(),
      explanation: z.string(),
      verdict: z.string().nullable().optional(),
      tests_passed: z.number().nullable().optional(),
      tests_total: z.number().nullable().optional(),
    }),
  ),
});

const adminSchema = z.object({
  id: z.string(),
  slug: z.string(),
  status: z.enum(["draft", "published"]),
  title: z.string(),
  category: z.string(),
  description: z.string(),
  course_id: z.string().nullable(),
  estimated_minutes: z.number(),
  attempts_allowed: z.number(),
  passing_percent: z.number(),
  questions: z.array(
    z.object({
      id: z.string(),
      type,
      difficulty,
      prompt: z.string(),
      domain: z.string(),
      explanation: z.string(),
      options: z.array(z.string()),
      correct_option: z.number().nullable(),
      accepted_answers: z.array(z.string()),
      problem_id: z.string().nullable(),
      starter_code: z.string(),
    }),
  ),
});

const reviewSchema = z.object({
  attempt_id: z.string(),
  question_id: z.string(),
  assessment_title: z.string(),
  learner_name: z.string(),
  type,
  prompt: z.string(),
  answer: z.string(),
  accepted_answers: z.array(z.string()),
  submitted_at: z.string(),
});

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

const attemptPath = (id: string) => `/assessments/attempts/${encodeURIComponent(id)}`;
const adminPath = (id?: string) => `/admin/assessments${id ? `/${encodeURIComponent(id)}` : ""}`;

export function submitAnswerToApi(submission: AssessmentSubmission): Promise<GradeResult> {
  const { attempt_id, question_id, answer, time_spent_ms } = submission;
  // The attempt screen's draft also carries `type`; the API rejects unknown fields.
  const { type: _type, ...fields } = answer as AssessmentSubmission["answer"] & { type?: string };
  return apiRequest(
    `${attemptPath(attempt_id)}/submit`,
    apiGradeResultSchema,
    send("POST", { question_id, time_spent_ms, ...fields }),
  );
}

export function getAttemptResultFromApi(attemptId: string): Promise<AttemptResult> {
  return apiRequest(`${attemptPath(attemptId)}/result`, resultSchema);
}

export function listAdminAssessmentsFromApi(): Promise<AdminAssessment[]> {
  return apiRequest(adminPath(), adminSchema.array());
}

export function saveAssessmentInApi(
  id: string | null,
  input: AssessmentInput,
): Promise<AdminAssessment> {
  return apiRequest(adminPath(id ?? undefined), adminSchema, send(id ? "PUT" : "POST", input));
}

export function setAssessmentPublishedInApi(
  id: string,
  published: boolean,
): Promise<AdminAssessment> {
  const action = published ? "publish" : "unpublish";
  return apiRequest(`${adminPath(id)}/${action}`, adminSchema, send("POST"));
}

export function listPendingReviewsFromApi(): Promise<PendingReview[]> {
  return apiRequest("/admin/assessments/reviews", reviewSchema.array());
}

export async function gradeReviewInApi(
  attemptId: string,
  questionId: string,
  correct: boolean,
): Promise<void> {
  await apiRequest(
    `/admin/assessments/reviews/${encodeURIComponent(attemptId)}/${encodeURIComponent(questionId)}`,
    z.undefined(),
    send("POST", { correct }),
  );
}
