/**
 * Staff problem authoring data boundary: the FastAPI studio routes in backend mode, an
 * in-memory edit of the demo problems otherwise (lost on reload).
 */
import {
  listStudioProblemsFromApi,
  saveStudioProblemFromApi,
  setStudioProblemPublishedFromApi,
} from "@/lib/api/client";
import { AUTH_MODE } from "@/lib/config";
import type { AdminProblem, HiddenCase, Problem, ProblemInput } from "@/lib/contracts/judge";
import { demoDrafts, MOCK_PROBLEMS, MOCK_PROBLEMS_BY_ID } from "@/lib/fixtures/seed/judge";
import { MockDataError } from "./errors";
import { delay } from "./helpers";

const backend = AUTH_MODE === "backend";
const demoHidden = new Map<string, HiddenCase[]>();

function toAdmin(problem: Problem): AdminProblem {
  const { success_rate_pct: _rate, hidden_test_count: _count, expected_solution: _solution, ...rest } =
    problem;
  return {
    ...rest,
    is_free: false,
    published: !demoDrafts.has(problem.id),
    // Seeded problems have no stored cases; their samples stand in.
    hidden_cases:
      demoHidden.get(problem.id) ??
      problem.sample_cases.map((c) => ({ input: c.input, expected_output: c.output })),
  };
}

function find(problemId: string): Problem {
  const problem = MOCK_PROBLEMS_BY_ID.get(problemId);
  if (!problem) throw new MockDataError("problem_not_found", "Problem was not found.", 404);
  return problem;
}

function requireHidden(cases: HiddenCase[]): void {
  if (cases.length === 0) {
    throw new MockDataError(
      "no_hidden_cases",
      "Add at least one hidden test case before publishing.",
      422,
    );
  }
}

export async function listStudioProblems(): Promise<AdminProblem[]> {
  if (backend) return listStudioProblemsFromApi();
  await delay(150);
  return MOCK_PROBLEMS.map(toAdmin);
}

export async function saveStudioProblem(
  input: ProblemInput,
  problemId?: string,
): Promise<AdminProblem> {
  if (backend) return saveStudioProblemFromApi(input, problemId);
  await delay(150);
  const { hidden_cases, is_free: _free, ...fields } = input;
  const existing = problemId ? find(problemId) : undefined;
  if (existing && !demoDrafts.has(existing.id)) requireHidden(hidden_cases);
  const id = existing?.id ?? `p-demo-${crypto.randomUUID()}`;
  const problem: Problem = {
    success_rate_pct: 0,
    ...existing,
    ...fields,
    id,
    slug: existing?.slug ?? id,
    hidden_test_count: hidden_cases.length,
  };
  if (existing) MOCK_PROBLEMS[MOCK_PROBLEMS.indexOf(existing)] = problem;
  else {
    MOCK_PROBLEMS.push(problem);
    demoDrafts.add(id);
  }
  MOCK_PROBLEMS_BY_ID.set(id, problem);
  demoHidden.set(id, hidden_cases);
  return toAdmin(problem);
}

export async function setStudioProblemPublished(
  problemId: string,
  published: boolean,
): Promise<AdminProblem> {
  if (backend) return setStudioProblemPublishedFromApi(problemId, published);
  await delay(150);
  const problem = find(problemId);
  if (published) {
    requireHidden(toAdmin(problem).hidden_cases);
    demoDrafts.delete(problemId);
  } else demoDrafts.add(problemId);
  return toAdmin(problem);
}
