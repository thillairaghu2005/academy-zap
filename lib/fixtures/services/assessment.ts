import {
  getAssessmentAttemptFromApi,
  getAssessmentComboFromApi,
  getAssessmentFromApi,
  listAssessmentAttemptsFromApi,
  listAssessmentsFromApi,
  reportAssessmentTelemetryFromApi,
  startAssessmentFromApi,
  submitAssessmentFromApi,
  ApiError,
} from "@/lib/api/client";
import {
  getAttemptResultFromApi,
  gradeReviewInApi,
  listAdminAssessmentsFromApi,
  listPendingReviewsFromApi,
  saveAssessmentInApi,
  setAssessmentPublishedInApi,
  submitAnswerToApi,
} from "@/lib/api/assessments";
import type {
  AdminAssessment,
  Assessment,
  AssessmentInput,
  AttemptResult,
  PendingReview,
  AssessmentAttempt,
  AssessmentAttemptSummary,
  AssessmentSubmission,
  AssessmentSubmittedEvent,
  ComboState,
  GradeResult,
  TelemetryEvent,
} from "@/lib/contracts/assessment";
import { AUTH_MODE } from "@/lib/config";
import { trackDemoEvent } from "@/lib/fixtures/store/analytics";
import {
  ANSWER_KEYS,
  EXPLANATIONS,
  MOCK_ASSESSMENTS,
  MOCK_ASSESSMENTS_BY_ID,
  MOCK_BOOM_ASSESSMENT_ID,
  MOCK_MISSING_ASSESSMENT_ID,
  bestCombo,
  comboFor,
  enforceAttemptTimeout,
  finalizeIfGraded,
  gradeAnswerServerSide,
  mockAttempts,
  persistAttempts,
  pointsFor,
  type StoredAttempt,
} from "@/lib/fixtures/seed/assessment";

/* ------------------------------------------------------------------ */
/*  Assessment data boundary (slice 03 §12/§13).                       */
/*                                                                     */
/*  `AUTH_MODE=demo`  → isolated demo fixtures + localStorage attempt  */
/*                      store, graded deterministically by the demo    */
/*                      service (never fake HTTP).                     */
/*  `AUTH_MODE=backend` → the same shapes from the FastAPI Assessment  */
/*                      Engine; the backend is the only grader.        */
/* ------------------------------------------------------------------ */

/* ------------------------------ demo ------------------------------ */

/** Unpublished in this tab: demo authoring is in memory and lost on reload. */
const demoDrafts = new Set<string>();

async function listDemoAssessments(): Promise<Assessment[]> {
  return MOCK_ASSESSMENTS.filter((a) => !demoDrafts.has(a.id));
}

async function getDemoAssessment(assessmentId: string): Promise<Assessment> {
  if (assessmentId === MOCK_MISSING_ASSESSMENT_ID) {
    throw new ApiError(404, "Assessment not found.");
  }
  const assessment = MOCK_ASSESSMENTS_BY_ID.get(assessmentId);
  if (!assessment || demoDrafts.has(assessmentId)) {
    throw new ApiError(404, "Assessment not found.");
  }
  return assessment;
}

async function startDemoAttempt(
  assessmentId: string,
  userId: string,
  _attemptNumber: number,
): Promise<AssessmentAttempt> {
  if (assessmentId === MOCK_BOOM_ASSESSMENT_ID) {
    throw new ApiError(503, "The assessment engine is temporarily unavailable.");
  }
  const assessment = MOCK_ASSESSMENTS_BY_ID.get(assessmentId);
  if (!assessment) throw new ApiError(404, "Assessment not found.");
  const existing = [...mockAttempts.values()].filter(
    (attempt) => attempt.assessment_id === assessmentId && attempt.user_id === userId,
  );
  if (existing.length >= assessment.attempts_allowed) {
    throw new ApiError(409, "You have used all attempts for this assessment.");
  }
  const attempt: AssessmentAttempt = {
    attempt_id: crypto.randomUUID(),
    assessment_id: assessmentId,
    user_id: userId,
    status: "in_progress",
    attempt_number: existing.length + 1,
    started_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + assessment.estimated_minutes * 60_000).toISOString(),
    answers: [],
    score: 0,
    integrity_flags: [],
    submitted_at: null,
    total_score: assessment.questions.reduce((sum, q) => sum + pointsFor(q.difficulty), 0),
    passed: false,
  };
  mockAttempts.set(attempt.attempt_id, attempt);
  persistAttempts();
  return attempt;
}

async function getDemoAttempt(attemptId: string, _userId?: string): Promise<AssessmentAttempt> {
  const attempt = mockAttempts.get(attemptId);
  if (!attempt) throw new ApiError(404, "Assessment attempt not found.");
  enforceAttemptTimeout(attempt);
  return attempt;
}

async function getDemoComboState(attemptId: string, _userId?: string): Promise<ComboState> {
  const attempt = mockAttempts.get(attemptId);
  if (!attempt) throw new ApiError(404, "Assessment attempt not found.");
  return comboFor(attempt);
}

async function listDemoAttemptsForAssessment(
  assessmentId: string,
  userId: string,
): Promise<AssessmentAttemptSummary[]> {
  const assessment = MOCK_ASSESSMENTS_BY_ID.get(assessmentId);
  if (!assessment) throw new ApiError(404, "Assessment not found.");
  const rows = [...mockAttempts.values()]
    .filter((attempt) => attempt.assessment_id === assessmentId && attempt.user_id === userId)
    .sort((a, b) => b.attempt_number - a.attempt_number);
  const totalScore = assessment.questions.reduce((sum, q) => sum + pointsFor(q.difficulty), 0);
  return rows.map((attempt) => ({
    attempt_id: attempt.attempt_id,
    attempt_number: attempt.attempt_number,
    status: attempt.status,
    score: attempt.score,
    passed:
      attempt.status === "submitted" &&
      totalScore > 0 &&
      (attempt.score / totalScore) * 100 >= assessment.passing_percent,
    correct_count: attempt.answers.filter((answer) => answer.correct).length,
    question_count: assessment.questions.length,
    max_combo: bestCombo(attempt),
    submitted_at: attempt.submitted_at,
  }));
}

async function submitDemoAnswer(
  submission: AssessmentSubmission,
  _userId?: string,
): Promise<GradeResult> {
  return gradeAnswerServerSide(submission);
}

async function submitDemoAssessment(
  attemptId: string,
  _userId?: string,
): Promise<AssessmentSubmittedEvent> {
  const attempt = mockAttempts.get(attemptId);
  if (!attempt) throw new ApiError(404, "Assessment attempt not found.");
  if (attempt.status !== "in_progress") {
    throw new ApiError(409, "This assessment attempt is no longer in progress.");
  }
  const assessment = MOCK_ASSESSMENTS_BY_ID.get(attempt.assessment_id);
  if (!assessment) throw new ApiError(404, "Assessment not found.");
  if (attempt.answers.length < assessment.questions.length) {
    throw new ApiError(409, "Answer every question before submitting.");
  }
  attempt.status = "pending";
  attempt.submitted_at = new Date().toISOString();
  finalizeIfGraded(attempt);
  persistAttempts();
  const totalScore = assessment.questions.reduce((sum, q) => sum + pointsFor(q.difficulty), 0);
  const scorePct = totalScore > 0 ? (attempt.score / totalScore) * 100 : 0;
  if (AUTH_MODE === "demo") {
    // Mirrors the judge/lab engines so the admin analytics summary's
    // assessment-submission count reflects real learner activity.
    trackDemoEvent("assessment_submitted", {
      assessment_id: assessment.id,
      passed: scorePct >= assessment.passing_percent,
    });
  }
  return {
    event_type: "assessment.submitted",
    assessment_id: assessment.id,
    attempt_id: attempt.attempt_id,
    score: attempt.score,
    total_score: totalScore,
    correct_count: attempt.answers.filter((answer) => answer.correct).length,
    question_count: assessment.questions.length,
    time_taken_seconds: Math.max(
      0,
      Math.round(
        (new Date(attempt.submitted_at).getTime() - new Date(attempt.started_at).getTime()) /
          1000,
      ),
    ),
    max_combo: bestCombo(attempt),
    integrity_flags: attempt.integrity_flags,
    passed: scorePct >= assessment.passing_percent,
  };
}

async function reportDemoTelemetry(event: TelemetryEvent, _userId?: string): Promise<void> {
  const attempt = mockAttempts.get(event.attempt_id);
  if (!attempt) throw new ApiError(404, "Assessment attempt not found.");
  const flag = `${event.type}@${event.occurred_at}`;
  if (!attempt.integrity_flags.includes(flag)) {
    attempt.integrity_flags = [...attempt.integrity_flags, flag];
    persistAttempts();
  }
}

async function getDemoResult(attemptId: string): Promise<AttemptResult> {
  const attempt: StoredAttempt = await getDemoAttempt(attemptId);
  const assessment = MOCK_ASSESSMENTS_BY_ID.get(attempt.assessment_id);
  if (!assessment) throw new ApiError(404, "Assessment not found.");
  if (attempt.status === "in_progress") {
    throw new ApiError(409, "Submit the attempt to see its result.");
  }
  const questions = assessment.questions.map((q) => {
    const answer = attempt.answers.find((a) => a.question_id === q.id);
    const correct = answer ? answer.correct : false;
    return {
      question_id: q.id,
      type: q.type,
      prompt: q.prompt,
      domain: q.domain ?? "",
      your_answer: attempt.given?.[q.id] ?? "",
      correct,
      score: answer?.score ?? 0,
      points: pointsFor(q.difficulty),
      explanation:
        attempt.status === "expired" || correct === null ? "" : (EXPLANATIONS[q.id] ?? ""),
    };
  });
  const domains = new Map<string, AttemptResult["domains"][number]>();
  for (const q of questions) {
    const name = q.domain || "General";
    const entry = domains.get(name) ?? { domain: name, score: 0, total: 0, pending: 0 };
    entry.score += q.score;
    entry.total += q.points;
    entry.pending += q.correct === null ? 1 : 0;
    domains.set(name, entry);
  }
  return {
    attempt_id: attempt.attempt_id,
    assessment_id: assessment.id,
    title: assessment.title,
    status: attempt.status,
    attempt_number: attempt.attempt_number,
    attempts_used: [...mockAttempts.values()].filter(
      (a) => a.assessment_id === assessment.id && a.user_id === attempt.user_id,
    ).length,
    attempts_allowed: assessment.attempts_allowed,
    passing_percent: assessment.passing_percent,
    score: attempt.score,
    total_score: questions.reduce((sum, q) => sum + q.points, 0),
    passed: attempt.passed ?? false,
    domains: assessment.questions.some((q) => q.domain) ? [...domains.values()] : [],
    questions,
  };
}

/* --------------------------- demo staff --------------------------- */

const demoCourse = new Map<string, string>();
const demoProblem = new Map<string, string>();

function toAdmin(a: Assessment): AdminAssessment {
  return {
    id: a.id,
    slug: a.slug,
    status: demoDrafts.has(a.id) ? "draft" : "published",
    title: a.title,
    category: a.category,
    description: a.description,
    course_id: demoCourse.get(a.id) ?? null,
    estimated_minutes: a.estimated_minutes,
    attempts_allowed: a.attempts_allowed,
    passing_percent: a.passing_percent,
    questions: a.questions.map((q) => ({
      id: q.id,
      type: q.type,
      difficulty: q.difficulty,
      prompt: q.prompt,
      domain: q.domain ?? "",
      explanation: EXPLANATIONS[q.id] ?? "",
      options: q.options ?? [],
      correct_option: ANSWER_KEYS[q.id]?.option ?? null,
      accepted_answers: ANSWER_KEYS[q.id]?.accepted ?? [],
      problem_id: demoProblem.get(q.id) ?? null,
      starter_code: q.starter_code ?? "",
    })),
  };
}

function saveDemoAssessment(id: string | null, input: AssessmentInput): AdminAssessment {
  const existing = id ? MOCK_ASSESSMENTS_BY_ID.get(id) : undefined;
  const assessmentId = existing?.id ?? `assess-demo-${crypto.randomUUID()}`;
  const { questions, course_id, ...fields } = input;
  const assessment: Assessment = {
    ...fields,
    id: assessmentId,
    slug: existing?.slug ?? assessmentId,
    version: (existing?.version ?? 0) + 1,
    questions: questions.map((q) => {
      const questionId = q.id ?? `q-demo-${crypto.randomUUID()}`;
      EXPLANATIONS[questionId] = q.explanation;
      ANSWER_KEYS[questionId] = {
        option: q.correct_option ?? undefined,
        accepted: q.accepted_answers,
      };
      if (q.problem_id) demoProblem.set(questionId, q.problem_id);
      return {
        id: questionId,
        type: q.type,
        difficulty: q.difficulty,
        prompt: q.prompt,
        domain: q.domain,
        options: q.type === "mcq" ? q.options : undefined,
        starter_code: q.type === "code" ? q.starter_code : undefined,
      };
    }),
  };
  if (existing) MOCK_ASSESSMENTS[MOCK_ASSESSMENTS.indexOf(existing)] = assessment;
  else {
    MOCK_ASSESSMENTS.push(assessment);
    demoDrafts.add(assessmentId);
  }
  MOCK_ASSESSMENTS_BY_ID.set(assessmentId, assessment);
  if (course_id) demoCourse.set(assessmentId, course_id);
  return toAdmin(assessment);
}

function listDemoReviews(): PendingReview[] {
  return [...mockAttempts.values()]
    .filter((attempt: StoredAttempt) => attempt.status === "pending")
    .flatMap((attempt: StoredAttempt) => {
      const assessment = MOCK_ASSESSMENTS_BY_ID.get(attempt.assessment_id);
      return attempt.answers
        .filter((a) => a.correct === null)
        .flatMap((a) => {
          const question = assessment?.questions.find((q) => q.id === a.question_id);
          if (!assessment || !question) return [];
          return [
            {
              attempt_id: attempt.attempt_id,
              question_id: question.id,
              assessment_title: assessment.title,
              learner_name: attempt.user_id,
              type: question.type,
              prompt: question.prompt,
              answer: attempt.given?.[question.id] ?? "",
              accepted_answers: ANSWER_KEYS[question.id]?.accepted ?? [],
              submitted_at: attempt.submitted_at ?? attempt.started_at,
            },
          ];
        });
    });
}

function gradeDemoReview(attemptId: string, questionId: string, correct: boolean): void {
  const attempt = mockAttempts.get(attemptId);
  const question = MOCK_ASSESSMENTS_BY_ID.get(attempt?.assessment_id ?? "")?.questions.find(
    (q) => q.id === questionId,
  );
  const answer = attempt?.answers.find((a) => a.question_id === questionId && a.correct === null);
  if (!attempt || !question || !answer || attempt.status !== "pending") {
    throw new ApiError(409, "This answer is not waiting for manual grading.");
  }
  answer.correct = correct;
  answer.score = correct ? pointsFor(question.difficulty) : 0;
  attempt.score += answer.score;
  finalizeIfGraded(attempt);
  persistAttempts();
}

/* ----------------------------- boundary --------------------------- */

export const getAttemptResult = (attemptId: string): Promise<AttemptResult> =>
  AUTH_MODE === "backend" ? getAttemptResultFromApi(attemptId) : getDemoResult(attemptId);

export const listAdminAssessments = async (): Promise<AdminAssessment[]> =>
  AUTH_MODE === "backend" ? listAdminAssessmentsFromApi() : MOCK_ASSESSMENTS.map(toAdmin);

export const saveAssessment = async (
  id: string | null,
  input: AssessmentInput,
): Promise<AdminAssessment> =>
  AUTH_MODE === "backend" ? saveAssessmentInApi(id, input) : saveDemoAssessment(id, input);

export const setAssessmentPublished = async (
  id: string,
  published: boolean,
): Promise<AdminAssessment> => {
  if (AUTH_MODE === "backend") return setAssessmentPublishedInApi(id, published);
  const assessment = MOCK_ASSESSMENTS_BY_ID.get(id);
  if (!assessment) throw new ApiError(404, "Assessment not found.");
  if (published && assessment.questions.length === 0) {
    throw new ApiError(422, "Add at least one question before publishing.");
  }
  if (published) demoDrafts.delete(id);
  else demoDrafts.add(id);
  return toAdmin(assessment);
};

export const listPendingReviews = async (): Promise<PendingReview[]> =>
  AUTH_MODE === "backend" ? listPendingReviewsFromApi() : listDemoReviews();

export const gradeReview = async (
  attemptId: string,
  questionId: string,
  correct: boolean,
): Promise<void> =>
  AUTH_MODE === "backend"
    ? gradeReviewInApi(attemptId, questionId, correct)
    : gradeDemoReview(attemptId, questionId, correct);

export const listAssessments = (): Promise<Assessment[]> =>
  AUTH_MODE === "backend" ? listAssessmentsFromApi() : listDemoAssessments();

export const getAssessment = (assessmentId: string): Promise<Assessment> =>
  AUTH_MODE === "backend" ? getAssessmentFromApi(assessmentId) : getDemoAssessment(assessmentId);

export const startAttempt = (
  assessmentId: string,
  userId: string,
  attemptNumber: number,
): Promise<AssessmentAttempt> =>
  AUTH_MODE === "backend"
    ? startAssessmentFromApi(assessmentId)
    : startDemoAttempt(assessmentId, userId, attemptNumber);

export const getAttempt = (attemptId: string, userId?: string): Promise<AssessmentAttempt> =>
  AUTH_MODE === "backend" ? getAssessmentAttemptFromApi(attemptId) : getDemoAttempt(attemptId, userId);

export const getComboState = (attemptId: string, userId?: string): Promise<ComboState> =>
  AUTH_MODE === "backend"
    ? getAssessmentComboFromApi(attemptId)
    : getDemoComboState(attemptId, userId);

export const listAttemptsForAssessment = (
  assessmentId: string,
  userId: string,
): Promise<AssessmentAttemptSummary[]> =>
  AUTH_MODE === "backend"
    ? listAssessmentAttemptsFromApi(assessmentId)
    : listDemoAttemptsForAssessment(assessmentId, userId);

export const submitAnswer = (
  submission: AssessmentSubmission,
  userId?: string,
): Promise<GradeResult> =>
  AUTH_MODE === "backend"
    ? submitAnswerToApi(submission)
    : submitDemoAnswer(submission, userId);

export const submitAssessment = (
  attemptId: string,
  userId?: string,
): Promise<AssessmentSubmittedEvent> =>
  AUTH_MODE === "backend"
    ? submitAssessmentFromApi(attemptId)
    : submitDemoAssessment(attemptId, userId);

export const reportTelemetry = (event: TelemetryEvent, userId?: string): Promise<void> =>
  AUTH_MODE === "backend"
    ? reportAssessmentTelemetryFromApi(event.attempt_id, event)
    : reportDemoTelemetry(event, userId);

export const getComboCurve = async (): Promise<{ count: number; multiplier: number }[]> =>
  Array.from({ length: 9 }, (_, count) => ({ count, multiplier: Math.min(3, 1 + count * 0.25) }));
