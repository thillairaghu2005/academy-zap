import { AUTH_MODE } from "@/lib/config";
import * as demoJudge from "@/lib/fixtures/services/judge";
import * as realJudge from "./judge";

const USE_DEMO = AUTH_MODE !== "backend";

export const listProblems = USE_DEMO ? demoJudge.listProblems : realJudge.listProblems;
export const listSolvedProblemIds = USE_DEMO ? demoJudge.listSolvedProblemIds : realJudge.listSolvedProblemIds;
export const getProblem = USE_DEMO ? demoJudge.getProblem : realJudge.getProblem;
export const submit = USE_DEMO ? demoJudge.submit : realJudge.submit;
export const getResult = USE_DEMO ? demoJudge.getResult : realJudge.getResult;
export const listSubmissions = USE_DEMO ? demoJudge.listSubmissions : realJudge.listSubmissions;
export const getEditorial = USE_DEMO ? demoJudge.getEditorial : realJudge.getEditorial;
export const listPeerSolutions = USE_DEMO ? demoJudge.listPeerSolutions : realJudge.listPeerSolutions;

/** SSE freshness is a real-API enhancement. The demo mock has no SSE backend — the
 * scripted `setTimeout` grader plus TanStack Query polling is authoritative there, so the
 * subscription is a no-op returning a safe cleanup function. */
export const subscribeToJudgeResult: typeof realJudge.subscribeToJudgeResult = USE_DEMO
  ? async () => () => {}
  : realJudge.subscribeToJudgeResult;
