import { AUTH_MODE } from "@/lib/config";
import * as demoLab from "@/lib/fixtures/services/lab";
import * as realLab from "./lab";
import type { LabDetail } from "@/lib/contracts/lab-notebook";

const USE_DEMO = AUTH_MODE !== "backend";

export const listLabs = USE_DEMO ? demoLab.listLabs : realLab.listLabs;
export const searchLabs = USE_DEMO ? demoLab.searchLabs : realLab.searchLabs;

/** Demo labs have no published notebook — the facade pins `notebook: null` so
 * catalog/detail surfaces behave identically in both modes. */
const demoGetLab: typeof realLab.getLab = async (identifier) => {
  const lab = await demoLab.getLab(identifier);
  return { ...lab, notebook: null } satisfies LabDetail;
};

export const getLab = USE_DEMO ? demoGetLab : realLab.getLab;
export const provisionSession = USE_DEMO
  ? demoLab.provisionSession
  : realLab.provisionSession;
export const provisionPreviewSession = USE_DEMO
  ? demoLab.provisionPreviewSession
  : realLab.provisionPreviewSession;

/**
 * Notebook engine calls (B6) are real-API only. Demo mode has no notebook
 * backend and the demo labs carry `notebook: null`, so the notebook route is
 * unreachable there; these throw a descriptive error as a safety net.
 */

const notebookUnavailable = () =>
  Promise.reject(
    new Error("The notebook engine is only available with the live backend."),
  );

export const getProgress = USE_DEMO
  ? notebookUnavailable
  : realLab.getProgress;
export const saveProgress = USE_DEMO
  ? notebookUnavailable
  : realLab.saveProgress;
export const executeCell = USE_DEMO
  ? notebookUnavailable
  : realLab.executeCell;
export const createCheckpoint = USE_DEMO
  ? notebookUnavailable
  : realLab.createCheckpoint;
export const completeLab = USE_DEMO
  ? notebookUnavailable
  : realLab.completeLab;