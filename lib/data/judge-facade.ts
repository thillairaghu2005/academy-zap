import { DEMO_MODE } from "@/lib/config";
import * as demoJudge from "@/lib/fixtures/services/judge";
import * as realJudge from "./judge";

export const listProblems = DEMO_MODE ? demoJudge.listProblems : realJudge.listProblems;
export const listSolvedProblemIds = DEMO_MODE ? demoJudge.listSolvedProblemIds : realJudge.listSolvedProblemIds;
export const getProblem = DEMO_MODE ? demoJudge.getProblem : realJudge.getProblem;
export const submit = DEMO_MODE ? demoJudge.submit : realJudge.submit;
export const getResult = DEMO_MODE ? demoJudge.getResult : realJudge.getResult;
export const listSubmissions = DEMO_MODE ? demoJudge.listSubmissions : realJudge.listSubmissions;
export const getEditorial = DEMO_MODE ? demoJudge.getEditorial : realJudge.getEditorial;
export const listPeerSolutions = DEMO_MODE ? demoJudge.listPeerSolutions : realJudge.listPeerSolutions;

/** SSE freshness is a real-API enhancement. The demo mock has no SSE backend — the
 * scripted `setTimeout` grader plus TanStack Query polling is authoritative there, so the
 * subscription is a no-op returning a safe cleanup function. */
export const subscribeToJudgeResult: typeof realJudge.subscribeToJudgeResult = DEMO_MODE
  ? async () => () => {}
  : realJudge.subscribeToJudgeResult;
