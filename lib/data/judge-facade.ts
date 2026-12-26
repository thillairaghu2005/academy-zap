import { AUTH_MODE } from "@/lib/config";
import * as demoJudge from "@/lib/fixtures/services/judge";
import * as realJudge from "./judge";

const demo = AUTH_MODE === "demo";

export const listProblems = demo ? demoJudge.listProblems : realJudge.listProblems;
export const listSolvedProblemIds = demo ? demoJudge.listSolvedProblemIds : realJudge.listSolvedProblemIds;
export const getProblem = demo ? demoJudge.getProblem : realJudge.getProblem;
export const submit = demo ? demoJudge.submit : realJudge.submit;
export const getResult = demo ? demoJudge.getResult : realJudge.getResult;
export const listSubmissions = demo ? demoJudge.listSubmissions : realJudge.listSubmissions;
export const getEditorial = demo ? demoJudge.getEditorial : realJudge.getEditorial;
export const listPeerSolutions = demo ? demoJudge.listPeerSolutions : realJudge.listPeerSolutions;

/** SSE freshness is a real-API enhancement. The demo mock has no SSE backend — the
 * scripted `setTimeout` grader plus TanStack Query polling is authoritative there, so the
 * subscription is a no-op returning a safe cleanup function. */
export const subscribeToJudgeResult: typeof realJudge.subscribeToJudgeResult = demo
  ? async () => () => {}
  : realJudge.subscribeToJudgeResult;
