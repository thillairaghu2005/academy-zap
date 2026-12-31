import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import type {
  CodeSubmission,
  Editorial,
  JudgeResult,
  PeerSolution,
  Problem,
  SubmissionAccepted,
} from "@/lib/contracts/judge";

const SSE_PREFIX =
  typeof window === "undefined"
    ? `${process.env.ZAPSTERS_API_URL ?? "http://127.0.0.1:8000"}/api/v1`
    : "/api/backend";

const verdictSchema = z.enum([
  "accepted",
  "wrong_answer",
  "time_limit_exceeded",
  "runtime_error",
  "compile_error",
]);

const judgeLanguageSchema = z.enum(["python", "java", "javascript", "cpp"]);

const sampleCaseSchema = z.object({
  input: z.string(),
  output: z.string(),
  // The API sends null when a sample has no explanation.
  explanation: z.string().nullish().transform((value) => value ?? undefined),
});

const apiProblemSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  difficulty: z.enum(["easy", "medium", "hard"]),
  estimated_minutes: z.number(),
  success_rate_pct: z.number(),
  topics: z.array(z.string()),
  statement: z.string(),
  constraints: z.array(z.string()),
  starter_code: z.string(),
  sample_cases: z.array(sampleCaseSchema),
  hidden_test_count: z.number(),
  time_limit_ms: z.number(),
  memory_limit_kb: z.number(),
  expected_solution: z.string().nullable().optional(),
});

const apiProblemsSchema = z.array(apiProblemSchema);

const apiSubmissionAcceptedSchema = z.object({
  submission_id: z.string().uuid(),
  status: z.enum(["queued", "graded"]),
  received_at: z.string(),
});

const apiJudgeResultCaseSchema = z.object({
  index: z.number(),
  status: verdictSchema,
  hidden: z.boolean(),
  runtime_ms: z.number(),
  memory_kb: z.number(),
  input: z.string().nullable().optional(),
  expected: z.string().nullable().optional(),
  received: z.string().nullable().optional(),
});

const apiJudgeResultSchema = z.object({
  submission_id: z.string().uuid(),
  problem_id: z.string().uuid(),
  verdict: verdictSchema,
  runtime_ms: z.number(),
  memory_kb: z.number(),
  test_cases_passed: z.number(),
  test_cases_total: z.number(),
  stdout: z.string(),
  stderr: z.string().nullable(),
  compile_output: z.string().nullable(),
  cases: z.array(apiJudgeResultCaseSchema).nullable().optional(),
  graded_at: z.string(),
});

const apiEditorialSchema = z.object({
  problem_id: z.string().uuid(),
  markdown_content: z.string(),
  author_id: z.string().uuid(),
  published_at: z.string(),
});

const apiPeerSolutionSchema = z.object({
  submission_id: z.string().uuid(),
  problem_id: z.string().uuid(),
  user_id: z.string().uuid(),
  user_name: z.string(),
  user_avatar: z.string(),
  language: judgeLanguageSchema,
  source_code: z.string(),
  runtime_ms: z.number(),
  memory_kb: z.number(),
  submitted_at: z.string(),
});

const apiTicketSchema = z.object({
  ticket: z.string().min(16),
});

function toProblem(raw: z.infer<typeof apiProblemSchema>): Problem {
  return {
    ...raw,
    expected_solution: raw.expected_solution ?? undefined,
  };
}

function toJudgeResult(raw: z.infer<typeof apiJudgeResultSchema>): JudgeResult {
  return {
    ...raw,
    cases: raw.cases?.map((c) => ({
      ...c,
      input: c.input ?? undefined,
      expected: c.expected ?? undefined,
      received: c.received ?? undefined,
    })),
  };
}

export async function listProblems(): Promise<Problem[]> {
  const rows = await apiRequest("/problems", apiProblemsSchema, { method: "GET" });
  return rows.map(toProblem);
}

export async function listSolvedProblemIds(_userId: string): Promise<string[]> {
  return apiRequest("/judge/solved", z.array(z.string()));
}

export async function getProblem(problemId: string): Promise<Problem> {
  const row = await apiRequest(`/problems/${encodeURIComponent(problemId)}`, apiProblemSchema, { method: "GET" });
  return toProblem(row);
}

export async function submit(
  submission: CodeSubmission,
): Promise<SubmissionAccepted> {
  return await apiRequest("/judge/submit", apiSubmissionAcceptedSchema, {
    method: "POST",
    body: JSON.stringify(submission),
  });
}

export async function getResult(
  submissionId: string,
  _userId?: string,
): Promise<JudgeResult | null> {
  try {
    const data = await apiRequest(
      `/judge/submissions/${encodeURIComponent(submissionId)}`,
      apiJudgeResultSchema,
      { method: "GET" },
    );
    return toJudgeResult(data);
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "status" in err &&
      (err as { status?: unknown }).status === 404
    ) {
      return null;
    }
    throw err;
  }
}

export async function listSubmissions(
  problemId: string,
  _userId: string,
): Promise<JudgeResult[]> {
  const rows = await apiRequest(
    `/judge/submissions?problem_id=${encodeURIComponent(problemId)}`,
    z.array(apiJudgeResultSchema),
  );
  return rows.map(toJudgeResult);
}

export async function getEditorial(problemId: string): Promise<Editorial> {
  return await apiRequest(
    `/judge/problems/${encodeURIComponent(problemId)}/editorial`,
    apiEditorialSchema,
    { method: "GET" },
  );
}

export async function listPeerSolutions(problemId: string): Promise<PeerSolution[]> {
  return await apiRequest(
    `/judge/problems/${encodeURIComponent(problemId)}/solutions`,
    z.array(apiPeerSolutionSchema),
    { method: "GET" },
  );
}

// Subscribe to SSE (F-7): EventSource cannot set an Authorization header, so the
// authenticated API client first exchanges the access token for a short-lived SINGLE-USE
// ticket bound to the submission owner, then opens the stream with the ticket in the URL.
// The ticket is consumed on first use, never reused, and never the access token itself.
export async function subscribeToJudgeResult(
  submissionId: string,
  onResult: () => void,
): Promise<() => void> {
  const ticketResponse = await apiRequest(
    `/judge/submissions/${encodeURIComponent(submissionId)}/ticket`,
    apiTicketSchema,
    { method: "POST" },
  );

  const url = `${SSE_PREFIX}/judge/submissions/${encodeURIComponent(submissionId)}/stream?ticket=${encodeURIComponent(ticketResponse.ticket)}`;
  const es = new EventSource(url);

  es.addEventListener("result_ready", () => {
    onResult();
    es.close();
  });

  es.addEventListener("error", () => {
    // Auth failures (replayed/expired ticket) surface here — the caller's TanStack Query
    // polling remains authoritative and simply continues.
    es.close();
  });

  return () => {
    es.close();
  };
}
