/**
 * Internship data boundary: the FastAPI routes in backend mode, the demo engine otherwise.
 *
 * Every call except the two public reads takes the signed-in user first; the backend ignores it
 * (it has the token), the demo engine enforces the access rules with it.
 */
import * as api from "@/lib/api/client";
import { AUTH_MODE } from "@/lib/config";
import {
  RESUME_MAX_BYTES,
  WORK_MAX_BYTES,
  WORK_TYPES,
  type PublicProgram,
  type UploadedFile,
  type UploadTicket,
} from "@/lib/contracts/internships";
import type { SessionUser } from "@/lib/contracts/session";

import * as demo from "./engines/internships";
import { MockDataError } from "./errors";
import { postFile } from "./studio";

const backend = AUTH_MODE === "backend";

function pick<A extends unknown[], R>(
  remote: (...args: A) => Promise<R>,
  local: (actor: SessionUser, ...args: A) => Promise<R>,
) {
  return (actor: SessionUser, ...args: A): Promise<R> =>
    backend ? remote(...args) : local(actor, ...args);
}

/* Public */
export const listOpenInternships = (): Promise<PublicProgram[]> =>
  backend ? api.listOpenInternshipsFromApi() : demo.listOpenInternships();
export const getInternship = (programId: string): Promise<PublicProgram> =>
  backend ? api.getInternshipFromApi(programId) : demo.getInternship(programId);

/* Uploads: check, ask for a ticket, post straight to storage. */
async function upload(
  file: File,
  types: string[],
  maxBytes: number,
  ticket: (input: { content_type: string; size_bytes: number }) => Promise<UploadTicket>,
  onProgress: (percent: number) => void,
): Promise<UploadedFile> {
  if (!types.includes(file.type)) {
    throw new MockDataError("bad_type", "This type of file is not accepted.", 422);
  }
  if (file.size > maxBytes) {
    const limit = maxBytes / 1024 ** 2;
    throw new MockDataError("too_large", `The file is larger than ${limit} MB.`, 422);
  }
  if (!backend) {
    onProgress(100);
    return { file_key: demo.storeFile(file), file_name: file.name };
  }
  const issued = await ticket({ content_type: file.type, size_bytes: file.size });
  await postFile(issued.url, issued.fields, file, onProgress);
  return { file_key: issued.key, file_name: file.name };
}

/** PDF up to 5 MB. Pass the returned `file_key` to `applyToInternship` as `resume_key`. */
export const uploadResume = (
  programId: string,
  file: File,
  onProgress: (percent: number) => void = () => {},
) =>
  upload(
    file,
    ["application/pdf"],
    RESUME_MAX_BYTES,
    (input) => api.requestResumeUploadFromApi(programId, input),
    onProgress,
  );
export const uploadTaskFile = (
  programId: string,
  taskId: string,
  file: File,
  onProgress: (percent: number) => void = () => {},
) =>
  upload(
    file,
    WORK_TYPES,
    WORK_MAX_BYTES,
    (input) => api.requestWorkUploadFromApi(programId, taskId, input),
    onProgress,
  );
export const uploadResourceFile = (
  programId: string,
  file: File,
  onProgress: (percent: number) => void = () => {},
) =>
  upload(
    file,
    WORK_TYPES,
    WORK_MAX_BYTES,
    (input) => api.requestResourceUploadFromApi(programId, input),
    onProgress,
  );

/* Applicant */
export const applyToInternship = pick(api.applyToInternshipFromApi, demo.apply);
export const listMyApplications = pick(api.listMyApplicationsFromApi, demo.listMyApplications);
export const getMyResumeUrl = pick(api.getMyResumeUrlFromApi, demo.getMyResumeUrl);
export const acceptOffer = pick(api.acceptOfferFromApi, demo.acceptOffer);

/* Intern */
export const listMyInternships = pick(api.listMyInternshipsFromApi, demo.listMyInternships);
export const getWorkspace = pick(api.getWorkspaceFromApi, demo.getWorkspace);
export const getTask = pick(api.getTaskFromApi, demo.getTask);
export const moveTask = pick(api.moveTaskFromApi, demo.moveTask);
export const submitTask = pick(api.submitTaskFromApi, demo.submitTask);
export const getMyWorkFileUrl = pick(api.getMyWorkFileUrlFromApi, demo.getMyWorkFileUrl);
export const listMyResources = pick(api.listMyResourcesFromApi, demo.listMyResources);
export const getMyResourceFileUrl = pick(
  api.getMyResourceFileUrlFromApi,
  demo.getMyResourceFileUrl,
);
export const listMyCheckins = pick(api.listMyCheckinsFromApi, demo.listMyCheckins);
export const addCheckin = pick(api.addCheckinFromApi, demo.addCheckin);
export const replyToMyCheckin = pick(api.replyToMyCheckinFromApi, demo.replyToMyCheckin);
export const getMyEvaluations = pick(api.getMyEvaluationsFromApi, demo.getMyEvaluations);
export const saveSelfReview = pick(api.saveSelfReviewFromApi, demo.saveSelfReview);
export const getMyCompletion = pick(api.getMyCompletionFromApi, demo.getMyCompletion);

/* Staff */
export const listStaffMembers = pick(api.listStaffMembersFromApi, demo.listStaffMembers);
export const listPrograms = pick(api.listProgramsFromApi, demo.listPrograms);
export const getProgram = pick(api.getProgramFromApi, demo.getProgram);
export const saveProgram = pick(api.saveProgramFromApi, demo.saveProgram);
export const duplicateProgram = pick(api.duplicateProgramFromApi, demo.duplicateProgram);
export const listApplications = pick(api.listApplicationsFromApi, demo.listApplications);
export const updateApplication = pick(api.updateApplicationFromApi, demo.updateApplication);
export const addApplicationNote = pick(api.addApplicationNoteFromApi, demo.addApplicationNote);
export const bulkMoveApplications = pick(
  api.bulkMoveApplicationsFromApi,
  demo.bulkMoveApplications,
);
export const getResumeUrl = pick(api.getResumeUrlFromApi, demo.getResumeUrl);
export const listInterns = pick(api.listInternsFromApi, demo.listInterns);
export const getIntern = pick(api.getInternFromApi, demo.getIntern);
export const listTemplates = pick(api.listTemplatesFromApi, demo.listTemplates);
export const saveTemplate = pick(api.saveTemplateFromApi, demo.saveTemplate);
export const deleteTemplate = pick(api.deleteTemplateFromApi, demo.deleteTemplate);
export const assignTasks = pick(api.assignTasksFromApi, demo.assignTasks);
export const listReviewQueue = pick(api.listReviewQueueFromApi, demo.listReviewQueue);
export const getWorkFileUrl = pick(api.getWorkFileUrlFromApi, demo.getWorkFileUrl);
export const reviewSubmission = pick(api.reviewSubmissionFromApi, demo.reviewSubmission);
export const replyToCheckin = pick(api.replyToCheckinFromApi, demo.replyToCheckin);
export const evaluateIntern = pick(api.evaluateInternFromApi, demo.evaluateIntern);
export const listResources = pick(api.listResourcesFromApi, demo.listResources);
export const saveResource = pick(api.saveResourceFromApi, demo.saveResource);
export const deleteResource = pick(api.deleteResourceFromApi, demo.deleteResource);
export const getResourceFileUrl = pick(api.getResourceFileUrlFromApi, demo.getResourceFileUrl);
