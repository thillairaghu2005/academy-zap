import { z } from "zod";

import {
  apiAssessmentResultSchema,
  apiAssessmentSchema,
  apiAssessmentsSchema,
  apiBulkResultSchema,
  apiCustomerPageSchema,
  apiCustomerRecordSchema,
  apiImportResultSchema,
  apiPasswordLinkSchema,
  apiSegmentSchema,
  apiAdminProblemSchema,
  apiStaffNoteSchema,
  apiSupportAgentsSchema,
  apiTicketSchema,
  apiAttemptSchema,
  apiAttemptSummariesSchema,
  apiCertificatesSchema,
  apiCourseListSchema,
  apiLessonContentSchema,
  apiLessonMediaSchema,
  apiSignedManifestSchema,
  apiUploadTicketSchema,
  apiMyLearningSchema,
  apiCourseProgressSchema,
  apiCourseSchema,
  apiGradeResultSchema,
  apiEnrollmentSchema,
  apiBadgesSchema,
  apiCredentialVerifySchema,
  apiCredentialReviewDetailSchema,
  apiCredentialReviewListSchema,
  apiCredentialTransitionResultSchema,
  apiCurrentSeasonSchema,
  apiLeaderboardPageSchema,
  apiLeagueBoardSchema,
  apiLeagueStandingSchema,
  apiMyStandingSchema,
  apiProgressContextSchema,
  type ApiUser,
  apiUserSchema,
  authSessionSchema,
  tokenPairSchema,
  type AuthSession,
} from "@/lib/api/contracts";
import type {
  CatalogQuery,
  CertificateSummary,
  CourseInput,
  LessonMedia,
  SectionInput,
  SignedManifest,
  UploadKind,
} from "@/lib/contracts/content";
import type {
  BulkResult,
  CustomerPage,
  CustomerRecord,
  EntitlementGrant,
  ImportInput,
  ImportResult,
  PasswordLink,
  Segment,
  StaffNote,
  UserFilters,
  UserListQuery,
} from "@/lib/contracts/customers";
import type { AdminProblem, ProblemInput } from "@/lib/contracts/judge";
import type {
  CreateTicketInput,
  ReplyInput,
  SupportAgent,
  SupportTicket,
  TicketStatus,
} from "@/lib/contracts/support";
import type {
  Assessment,
  AssessmentAttempt,
  AssessmentAttemptSummary,
  AssessmentSubmittedEvent,
  AssessmentSubmission,
  Badge,
  BadgeVerifyResult,
  ComboState,
  Course,
  CourseProgress,
  CourseSummary,
  Enrollment,
  GradeResult,
  LeaderboardEntry,
  LeaderboardPage,
  MeilisearchCatalogResponse,
  ProgressContext,
} from "@/lib/contracts/index";
import * as intern from "@/lib/contracts/internships";
import type { LoginInput, RegisterInput } from "@/lib/contracts/session";
import { hueForId } from "@/lib/visual";

const API_PREFIX =
  typeof window === "undefined"
    ? `${process.env.ZAPSTERS_API_URL ?? "http://127.0.0.1:8000"}/api/v1`
    : "/api/backend";

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function clearAccessToken(): void {
  accessToken = null;
}

export function apiErrorMessage(error: unknown, fallback = "Please try again later."): string {
  return error instanceof ApiError ? error.message : fallback;
}

async function parseResponse(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

/** FastAPI sends validation errors (422) as a list of `{ msg }`. */
function errorText(detail: unknown): string {
  return Array.isArray(detail)
    ? detail.map((item) => (item as { msg?: string }).msg ?? "Invalid value").join(". ")
    : String(detail);
}

export async function apiRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit = {},
  allowRefresh = true,
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("accept", "application/json");
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  if (accessToken) {
    headers.set("authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(`${API_PREFIX}${path}`, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  if (response.status === 401 && allowRefresh && path !== "/auth/refresh") {
    const refreshed = await refreshAccessToken();
    if (refreshed) return apiRequest(path, schema, init, false);
  }

  const payload = await parseResponse(response);
  if (!response.ok) {
    const detail =
      typeof payload === "object" && payload !== null && "detail" in payload
        ? errorText(payload.detail)
        : "The request could not be completed.";
    throw new ApiError(response.status, detail);
  }

  return schema.parse(payload);
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  // Refresh tokens are single use and reuse ends the session, so tabs must take turns.
  const locked = (run: () => Promise<string | null>): Promise<string | null> =>
    typeof navigator !== "undefined" && navigator.locks
      ? navigator.locks.request("zapsters-refresh", run).then((token) => token)
      : run();

  refreshPromise = locked(async () => {
    try {
      const response = await fetch(`${API_PREFIX}/auth/refresh`, {
        method: "POST",
        headers: { accept: "application/json" },
        credentials: "include",
        cache: "no-store",
      });
      const payload = await parseResponse(response);
      if (!response.ok) {
        clearAccessToken();
        return null;
      }
      const parsed = tokenPairSchema.parse(payload);
      accessToken = parsed.access_token;
      return accessToken;
    } catch {
      clearAccessToken();
      return null;
    } finally {
      refreshPromise = null;
    }
  });

  return refreshPromise;
}

export function listOAuthProviders(): Promise<string[]> {
  return apiRequest("/auth/oauth/providers", z.array(z.string()));
}

export function getCurrentUser(): Promise<ApiUser> {
  return apiRequest("/auth/me", apiUserSchema);
}

export async function login(input: LoginInput): Promise<AuthSession> {
  const result = await apiRequest(
    "/auth/login",
    authSessionSchema,
    { method: "POST", body: JSON.stringify(input) },
    false,
  );
  accessToken = result.tokens.access_token;
  return result;
}

export async function register(input: RegisterInput): Promise<AuthSession> {
  const result = await apiRequest(
    "/auth/register",
    authSessionSchema,
    { method: "POST", body: JSON.stringify(input) },
    false,
  );
  accessToken = result.tokens.access_token;
  return result;
}

export async function logout(): Promise<void> {
  try {
    await apiRequest("/auth/logout", z.undefined(), { method: "POST" });
  } finally {
    clearAccessToken();
  }
}

function courseSummary(raw: z.infer<typeof apiCourseListSchema>["items"][number]): CourseSummary {
  return { ...raw, cover_hue: hueForId(raw.id), format: raw.format as CourseSummary["format"], career_track: raw.career_track as CourseSummary["career_track"] };
}

function courseDetail(raw: z.infer<typeof apiCourseSchema>): Course {
  return {
    ...raw,
    instructor: raw.instructor,
    syllabus: raw.syllabus.map((section) => ({
      ...section,
      lessons: section.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        kind: lesson.kind,
        duration_seconds: lesson.duration_seconds,
        position: lesson.position,
        isPreview: lesson.isPreview ?? lesson.is_preview ?? false,
        preview_body: lesson.preview_body,
        has_video: lesson.has_video ?? false,
        has_captions: lesson.has_captions ?? false,
        quiz: lesson.quiz,
        transcript: lesson.transcript,
        chapters: lesson.chapters,
      })),
    })),
    format: raw.format ?? undefined,
    career_track: raw.career_track as Course["career_track"],
    is_project_based: raw.is_project_based ?? false,
    certificate_included: raw.certificate_included ?? false,
  };
}

function toEnrollment(raw: z.infer<typeof apiEnrollmentSchema>): Enrollment {
  return raw;
}

function catalogParams(params: CatalogQuery, limit: number, offset: number): string {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  const filters = {
    q: params.query?.trim(),
    category: params.category,
    level: params.level,
    price: params.price,
    format: params.format,
    career_track: params.careerTrack,
    project_based: params.projectBased ? "true" : undefined,
    certificate: params.certificateIncluded ? "true" : undefined,
    sort: params.sort,
  };
  for (const [key, value] of Object.entries(filters)) {
    if (value && value !== "all") query.set(key, value);
  }
  return query.toString();
}

export async function searchCourses(params: CatalogQuery = {}): Promise<MeilisearchCatalogResponse> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, params.pageSize ?? 50);
  const result = await apiRequest(
    `/courses?${catalogParams(params, pageSize, (page - 1) * pageSize)}`,
    apiCourseListSchema,
  );
  return {
    hits: result.items.map(courseSummary),
    query: params.query ?? "",
    processingTimeMs: 0,
    limit: pageSize,
    offset: (page - 1) * pageSize,
    estimatedTotalHits: result.total,
  };
}

export async function getCourseFromApi(courseId: string): Promise<Course> {
  return courseDetail(await apiRequest(`/courses/${courseId}`, apiCourseSchema));
}

export async function getLessonFromApi(
  lessonId: string,
): Promise<z.infer<typeof apiLessonContentSchema>> {
  return apiRequest(`/lessons/${lessonId}`, apiLessonContentSchema);
}

export async function enrollCourse(courseId: string): Promise<Enrollment> {
  return toEnrollment(
    await apiRequest(`/courses/${courseId}/enroll`, apiEnrollmentSchema, { method: "POST" }),
  );
}

export async function getCourseProgressFromApi(courseId: string): Promise<CourseProgress> {
  return apiRequest(`/courses/${courseId}/progress`, apiCourseProgressSchema);
}

export async function listMyLearningFromApi(): Promise<z.infer<typeof apiMyLearningSchema>> {
  return apiRequest("/me/enrollments", apiMyLearningSchema);
}

export async function recordLessonProgressFromApi(
  lessonId: string,
  positionSeconds: number,
): Promise<CourseProgress> {
  return apiRequest(`/lessons/${lessonId}/progress`, apiCourseProgressSchema, {
    method: "POST",
    body: JSON.stringify({ position_seconds: positionSeconds }),
  });
}

export async function listAssessmentsFromApi(): Promise<Assessment[]> {
  const assessments = await apiRequest("/assessments", apiAssessmentsSchema);
  return assessments.map(assessmentDetail);
}

export async function getAssessmentFromApi(assessmentId: string): Promise<Assessment> {
  return assessmentDetail(await apiRequest(`/assessments/${assessmentId}`, apiAssessmentSchema));
}

function assessmentDetail(raw: z.infer<typeof apiAssessmentSchema>): Assessment {
  return {
    ...raw,
    questions: raw.questions.map((question) => ({
      ...question,
      options: question.options ?? undefined,
      starter_code: question.starter_code ?? undefined,
    })),
  };
}

export async function startAssessmentFromApi(assessmentId: string): Promise<AssessmentAttempt> {
  return apiRequest(`/assessments/${assessmentId}/attempts`, apiAttemptSchema, { method: "POST" });
}

export async function getAssessmentAttemptFromApi(attemptId: string): Promise<AssessmentAttempt> {
  return apiRequest(`/assessments/attempts/${attemptId}`, apiAttemptSchema);
}

export async function listAssessmentAttemptsFromApi(
  assessmentId: string,
): Promise<AssessmentAttemptSummary[]> {
  return apiRequest(`/assessments/${assessmentId}/attempts`, apiAttemptSummariesSchema);
}

export async function submitMcqAnswerFromApi(
  attemptId: string,
  answer: Pick<AssessmentSubmission, "question_id" | "answer" | "time_spent_ms">,
): Promise<GradeResult> {
  if (!("option_index" in answer.answer)) throw new ApiError(400, "Only MCQ answers are enabled in this slice.");
  return apiRequest(`/assessments/attempts/${attemptId}/submit`, apiGradeResultSchema, {
    method: "POST",
    body: JSON.stringify({ question_id: answer.question_id, option_index: answer.answer.option_index, time_spent_ms: answer.time_spent_ms }),
  });
}

export async function submitAssessmentFromApi(attemptId: string): Promise<AssessmentSubmittedEvent> {
  const result = await apiRequest(`/assessments/attempts/${attemptId}/submit-final`, apiAssessmentResultSchema, { method: "POST" });
  return { event_type: "assessment.submitted", assessment_id: result.assessment_id, attempt_id: result.attempt_id, score: result.score, total_score: result.total_score, correct_count: result.correct_count, question_count: result.question_count, time_taken_seconds: result.time_taken_seconds, max_combo: result.max_combo, integrity_flags: result.integrity_flags, passed: result.passed };
}

export async function reportAssessmentTelemetryFromApi(
  attemptId: string,
  event: { type: string; detail: string; occurred_at: string },
): Promise<void> {
  await apiRequest("/assessments/attempts/" + attemptId + "/telemetry", z.undefined(), { method: "POST", body: JSON.stringify(event) });
}

export async function getMyProgressFromApi(): Promise<ProgressContext> {
  return apiRequest("/me/progress", apiProgressContextSchema);
}

export async function getSseTicketFromApi(): Promise<string> {
  const result = await apiRequest(
    "/events/ticket",
    z.object({ ticket: z.string().min(16), expires_in: z.number() }),
    { method: "POST" },
  );
  return result.ticket;
}

export async function getLeaderboardFromApi(
  scope: string,
  offset: number,
  limit: number,
): Promise<LeaderboardPage> {
  const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  const page = await apiRequest(`/leaderboards/${scope}?${params.toString()}`, apiLeaderboardPageSchema);
  return { ...page, scope: page.scope as LeaderboardPage["scope"] };
}

export async function getMyStandingFromApi(scope: string): Promise<LeaderboardEntry | null> {
  return apiRequest(`/leaderboards/${scope}/me`, apiMyStandingSchema);
}

export async function getCurrentSeasonFromApi(): Promise<
  z.infer<typeof apiCurrentSeasonSchema>
> {
  return apiRequest("/seasons/current", apiCurrentSeasonSchema);
}

export async function getMyLeagueFromApi(): Promise<
  z.infer<typeof apiLeagueStandingSchema> | null
> {
  return apiRequest("/me/league", apiLeagueStandingSchema.nullable());
}

export async function getMyLeagueBoardFromApi(
  offset: number,
  limit: number,
): Promise<z.infer<typeof apiLeagueBoardSchema>> {
  const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  return apiRequest(`/me/league/leaderboard?${params.toString()}`, apiLeagueBoardSchema);
}

export async function getMyBadgesFromApi(): Promise<Badge[]> {
  return apiRequest("/me/badges", apiBadgesSchema);
}

export async function verifyCredentialFromApi(
  credentialId: string,
): Promise<BadgeVerifyResult> {
  return apiRequest(
    `/verify/${encodeURIComponent(credentialId)}`,
    apiCredentialVerifySchema,
  );
}

export async function getAssessmentComboFromApi(attemptId: string): Promise<ComboState> {
  const attempt = await getAssessmentAttemptFromApi(attemptId);
  let count = 0;
  for (const answer of [...attempt.answers].reverse()) {
    if (!answer.correct) break;
    count += 1;
  }
  return { count, multiplier: Math.min(3, 1 + count * 0.25), best: count };
}

export async function listCredentialReviewsFromApi(
  status: string,
): Promise<z.infer<typeof apiCredentialReviewListSchema>> {
  return apiRequest(`/admin/reviews/credentials?status=${status}`, apiCredentialReviewListSchema);
}

export async function getCredentialReviewFromApi(
  credentialId: string,
): Promise<z.infer<typeof apiCredentialReviewDetailSchema>> {
  return apiRequest(
    `/admin/reviews/credentials/${credentialId}`,
    apiCredentialReviewDetailSchema,
  );
}

export async function transitionCredentialFromApi(
  credentialId: string,
  toStatus: "verified" | "revoked",
  reason: string | null,
): Promise<z.infer<typeof apiCredentialTransitionResultSchema>> {
  return apiRequest(
    `/admin/reviews/credentials/${credentialId}/transition`,
    apiCredentialTransitionResultSchema,
    { method: "POST", body: JSON.stringify({ to_status: toStatus, reason }) },
  );
}

/* ------------------------------------------------------------------ */
/*  Studio, playback and certificates                                   */
/* ------------------------------------------------------------------ */

const studioCoursesSchema = apiCourseSchema.array();

export async function listStudioCoursesFromApi(): Promise<Course[]> {
  return (await apiRequest("/studio/courses", studioCoursesSchema)).map(courseDetail);
}

async function studioCourse(path: string, method = "GET", body?: unknown): Promise<Course> {
  return courseDetail(
    await apiRequest(`/studio/courses${path}`, apiCourseSchema, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

export const getStudioCourseFromApi = (id: string) => studioCourse(`/${id}`);
export const createStudioCourseFromApi = (input: CourseInput) => studioCourse("", "POST", input);
export const updateStudioCourseFromApi = (id: string, input: CourseInput) =>
  studioCourse(`/${id}`, "PUT", input);
export const saveSyllabusFromApi = (id: string, sections: SectionInput[]) =>
  studioCourse(`/${id}/syllabus`, "PUT", { sections });
export const publishStudioCourseFromApi = (id: string) => studioCourse(`/${id}/publish`, "POST");
export const unpublishStudioCourseFromApi = (id: string) =>
  studioCourse(`/${id}/unpublish`, "POST");

export async function deleteStudioCourseFromApi(id: string): Promise<void> {
  await apiRequest(`/studio/courses/${id}`, z.undefined(), { method: "DELETE" });
}

export function requestUploadFromApi(
  lessonId: string,
  input: { kind: UploadKind; content_type: string; size_bytes: number },
): Promise<z.infer<typeof apiUploadTicketSchema>> {
  return apiRequest(`/studio/lessons/${lessonId}/upload`, apiUploadTicketSchema, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function confirmUploadFromApi(
  lessonId: string,
  input: { kind: UploadKind; key: string; duration_seconds?: number },
): Promise<LessonMedia> {
  return apiRequest(`/studio/lessons/${lessonId}/upload/confirm`, apiLessonMediaSchema, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getPlaybackManifestFromApi(lessonId: string): Promise<SignedManifest> {
  return apiRequest(`/lessons/${lessonId}/manifest`, apiSignedManifestSchema);
}

export function listCertificatesFromApi(): Promise<CertificateSummary[]> {
  return apiRequest("/me/certificates", apiCertificatesSchema);
}

/* ------------------------------------------------------------------ */
/*  Support and customers                                               */
/* ------------------------------------------------------------------ */

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

/** `staff` picks the admin routes, which include internal notes. */
const ticketPath = (staff: boolean, id?: string) =>
  `${staff ? "/admin" : ""}/support/tickets${id ? `/${encodeURIComponent(id)}` : ""}`;

export function listTicketsFromApi(staff: boolean): Promise<SupportTicket[]> {
  return apiRequest(ticketPath(staff), apiTicketSchema.array());
}

export function getTicketFromApi(staff: boolean, id: string): Promise<SupportTicket> {
  return apiRequest(ticketPath(staff, id), apiTicketSchema);
}

export function createTicketFromApi(input: CreateTicketInput): Promise<SupportTicket> {
  return apiRequest(ticketPath(false), apiTicketSchema, send("POST", input));
}

export function replyToTicketFromApi(
  staff: boolean,
  id: string,
  input: ReplyInput,
): Promise<SupportTicket> {
  return apiRequest(`${ticketPath(staff, id)}/replies`, apiTicketSchema, send("POST", input));
}

export function updateTicketFromApi(
  id: string,
  patch: { status?: TicketStatus; assignee_id?: string | null },
): Promise<SupportTicket> {
  return apiRequest(ticketPath(true, id), apiTicketSchema, send("PATCH", patch));
}

export function listSupportAgentsFromApi(): Promise<SupportAgent[]> {
  return apiRequest("/admin/support/agents", apiSupportAgentsSchema);
}

function userParams(query: UserListQuery): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return params.toString();
}

export function listCustomersFromApi(query: UserListQuery): Promise<CustomerPage> {
  return apiRequest(`/admin/users?${userParams(query)}`, apiCustomerPageSchema);
}

export function getCustomerFromApi(userId: string): Promise<CustomerRecord> {
  return apiRequest(`/admin/users/${userId}`, apiCustomerRecordSchema);
}

export function addStaffNoteFromApi(userId: string, body: string): Promise<StaffNote> {
  return apiRequest(`/admin/users/${userId}/notes`, apiStaffNoteSchema, send("POST", { body }));
}

export async function grantAccessFromApi(userId: string, grant: EntitlementGrant): Promise<void> {
  await apiRequest(`/admin/users/${userId}/entitlements`, z.undefined(), send("POST", grant));
}

export async function revokeAccessFromApi(userId: string, productId: string): Promise<void> {
  await apiRequest(
    `/admin/users/${userId}/entitlements?product_id=${encodeURIComponent(productId)}`,
    z.undefined(),
    send("DELETE"),
  );
}

export function listUserTagsFromApi(): Promise<string[]> {
  return apiRequest("/admin/users/tags", z.array(z.string()));
}

export function bulkTagUsersFromApi(input: {
  user_ids: string[];
  add?: string[];
  remove?: string[];
}): Promise<BulkResult> {
  return apiRequest("/admin/users/bulk/tags", apiBulkResultSchema, send("POST", input));
}

export function bulkEnrolUsersFromApi(input: {
  user_ids: string[];
  course_id: string;
}): Promise<BulkResult> {
  return apiRequest("/admin/users/bulk/enrol", apiBulkResultSchema, send("POST", input));
}

export async function exportUsersCsvFromApi(filters: UserFilters): Promise<string> {
  const result = await apiRequest(
    `/admin/users/export?${userParams(filters)}`,
    z.object({ csv: z.string() }),
  );
  return result.csv;
}

export function importUsersFromApi(input: ImportInput): Promise<ImportResult> {
  return apiRequest("/admin/users/import", apiImportResultSchema, send("POST", input));
}

export function createPasswordLinkFromApi(userId: string): Promise<PasswordLink> {
  return apiRequest(`/admin/users/${userId}/password-link`, apiPasswordLinkSchema, send("POST"));
}

export async function setPasswordFromApi(token: string, password: string): Promise<void> {
  await apiRequest("/auth/set-password", z.undefined(), send("POST", { token, password }), false);
}

export function listSegmentsFromApi(): Promise<Segment[]> {
  return apiRequest("/admin/segments", apiSegmentSchema.array());
}

export function createSegmentFromApi(name: string, filters: UserFilters): Promise<Segment> {
  return apiRequest("/admin/segments", apiSegmentSchema, send("POST", { name, filters }));
}

export async function deleteSegmentFromApi(segmentId: string): Promise<void> {
  await apiRequest(`/admin/segments/${segmentId}`, z.undefined(), send("DELETE"));
}

/* ------------------------------------------------------------------ */
/*  Judge problem authoring                                             */
/* ------------------------------------------------------------------ */

export function listStudioProblemsFromApi(): Promise<AdminProblem[]> {
  return apiRequest("/studio/problems", apiAdminProblemSchema.array());
}

export function saveStudioProblemFromApi(
  input: ProblemInput,
  problemId?: string,
): Promise<AdminProblem> {
  return apiRequest(
    problemId ? `/studio/problems/${problemId}` : "/studio/problems",
    apiAdminProblemSchema,
    send(problemId ? "PUT" : "POST", input),
  );
}

export function setStudioProblemPublishedFromApi(
  problemId: string,
  published: boolean,
): Promise<AdminProblem> {
  return apiRequest(
    `/studio/problems/${problemId}/${published ? "publish" : "unpublish"}`,
    apiAdminProblemSchema,
    send("POST"),
  );
}

/* ------------------------------------------------------------------ */
/*  Internships                                                         */
/* ------------------------------------------------------------------ */

const me = (programId: string, rest = "") => `/me/internships/${programId}${rest}`;
const staffPath = (rest = "") => `/admin/internships${rest}`;
const downloadUrl = async (path: string) => (await apiRequest(path, intern.downloadSchema)).url;

export const listOpenInternshipsFromApi = () =>
  apiRequest("/internships", intern.publicProgramSchema.array());
export const getInternshipFromApi = (programId: string) =>
  apiRequest(`/internships/${programId}`, intern.publicProgramSchema);

export const requestResumeUploadFromApi = (
  programId: string,
  input: { content_type: string; size_bytes: number },
) =>
  apiRequest(
    `/internships/${programId}/resume-upload`,
    intern.uploadTicketSchema,
    send("POST", input),
  );
export const applyToInternshipFromApi = (programId: string, input: intern.ApplyInput) =>
  apiRequest(`/internships/${programId}/apply`, intern.myApplicationSchema, send("POST", input));
export const listMyApplicationsFromApi = () =>
  apiRequest("/me/internship-applications", intern.myApplicationSchema.array());
export const getMyResumeUrlFromApi = (applicationId: string) =>
  downloadUrl(`/me/internship-applications/${applicationId}/resume`);
export const acceptOfferFromApi = (applicationId: string) =>
  apiRequest(
    `/me/internship-applications/${applicationId}/accept`,
    intern.myApplicationSchema,
    send("POST"),
  );

export const listMyInternshipsFromApi = () =>
  apiRequest("/me/internships", intern.placementSchema.array());
export const getWorkspaceFromApi = (programId: string) =>
  apiRequest(me(programId), intern.workspaceSchema);
export const getTaskFromApi = (programId: string, taskId: string) =>
  apiRequest(me(programId, `/tasks/${taskId}`), intern.taskDetailSchema);
export const moveTaskFromApi = (
  programId: string,
  taskId: string,
  status: "todo" | "in_progress",
) =>
  apiRequest(
    me(programId, `/tasks/${taskId}`),
    intern.taskDetailSchema,
    send("PATCH", { status }),
  );
export const requestWorkUploadFromApi = (
  programId: string,
  taskId: string,
  input: { content_type: string; size_bytes: number },
) =>
  apiRequest(
    me(programId, `/tasks/${taskId}/upload`),
    intern.uploadTicketSchema,
    send("POST", input),
  );
export const submitTaskFromApi = (
  programId: string,
  taskId: string,
  input: intern.SubmissionInput,
) =>
  apiRequest(
    me(programId, `/tasks/${taskId}/submissions`),
    intern.taskDetailSchema,
    send("POST", input),
  );
export const getMyWorkFileUrlFromApi = (programId: string, taskId: string, submissionId: string) =>
  downloadUrl(me(programId, `/tasks/${taskId}/submissions/${submissionId}/file`));
export const listMyResourcesFromApi = (programId: string) =>
  apiRequest(me(programId, "/resources"), intern.resourceSchema.array());
export const getMyResourceFileUrlFromApi = (programId: string, resourceId: string) =>
  downloadUrl(me(programId, `/resources/${resourceId}/file`));
export const listMyCheckinsFromApi = (programId: string) =>
  apiRequest(me(programId, "/checkins"), intern.checkinSchema.array());
export const addCheckinFromApi = (programId: string, input: intern.CheckinInput) =>
  apiRequest(me(programId, "/checkins"), intern.checkinSchema.array(), send("POST", input));
export const replyToMyCheckinFromApi = (programId: string, checkinId: string, body: string) =>
  apiRequest(
    me(programId, `/checkins/${checkinId}/replies`),
    intern.checkinSchema.array(),
    send("POST", { body }),
  );
export const getMyEvaluationsFromApi = (programId: string) =>
  apiRequest(me(programId, "/evaluations"), intern.evaluationsSchema);
export const saveSelfReviewFromApi = (programId: string, input: intern.EvaluationInput) =>
  apiRequest(me(programId, "/self-review"), intern.evaluationsSchema, send("PUT", input));
export const getMyCompletionFromApi = (programId: string) =>
  apiRequest(me(programId, "/completion"), intern.completionSchema);

export const listStaffMembersFromApi = () =>
  apiRequest(staffPath("/staff"), intern.personSchema.array());
export const listProgramsFromApi = () => apiRequest(staffPath(), intern.programSchema.array());
export const getProgramFromApi = (programId: string) =>
  apiRequest(staffPath(`/${programId}`), intern.programSchema);
export const saveProgramFromApi = (input: intern.ProgramInput, programId?: string) =>
  apiRequest(
    staffPath(programId ? `/${programId}` : ""),
    intern.programSchema,
    send(programId ? "PUT" : "POST", input),
  );
export const duplicateProgramFromApi = (programId: string, input: intern.DuplicateInput) =>
  apiRequest(staffPath(`/${programId}/duplicate`), intern.programSchema, send("POST", input));
export const listApplicationsFromApi = (programId: string) =>
  apiRequest(staffPath(`/${programId}/applications`), intern.staffApplicationSchema.array());
export const updateApplicationFromApi = (applicationId: string, patch: intern.ApplicationPatch) =>
  apiRequest(
    staffPath(`/applications/${applicationId}`),
    intern.staffApplicationSchema,
    send("PATCH", patch),
  );
export const addApplicationNoteFromApi = (applicationId: string, body: string) =>
  apiRequest(
    staffPath(`/applications/${applicationId}/notes`),
    intern.staffApplicationSchema,
    send("POST", { body }),
  );
export const bulkMoveApplicationsFromApi = (
  programId: string,
  applicationIds: string[],
  stage: intern.StaffStage,
) =>
  apiRequest(
    staffPath(`/${programId}/applications/bulk`),
    intern.bulkMovedSchema,
    send("POST", { application_ids: applicationIds, stage }),
  );
export const getResumeUrlFromApi = (applicationId: string) =>
  downloadUrl(staffPath(`/applications/${applicationId}/resume`));
export const listInternsFromApi = (programId: string) =>
  apiRequest(staffPath(`/${programId}/interns`), intern.internRowSchema.array());
export const getInternFromApi = (applicationId: string) =>
  apiRequest(staffPath(`/interns/${applicationId}`), intern.internDetailSchema);
export const listTemplatesFromApi = (programId: string) =>
  apiRequest(staffPath(`/${programId}/tasks`), intern.templateSchema.array());
export const saveTemplateFromApi = (
  programId: string,
  input: intern.TemplateInput,
  templateId?: string,
) =>
  apiRequest(
    staffPath(templateId ? `/templates/${templateId}` : `/${programId}/tasks`),
    intern.templateSchema,
    send(templateId ? "PUT" : "POST", input),
  );
export async function deleteTemplateFromApi(templateId: string): Promise<void> {
  await apiRequest(staffPath(`/templates/${templateId}`), z.undefined(), send("DELETE"));
}
export const assignTasksFromApi = (programId: string, input: intern.AssignInput) =>
  apiRequest(
    staffPath(`/${programId}/assignments`),
    intern.assignResultSchema,
    send("POST", input),
  );
export const listReviewQueueFromApi = () =>
  apiRequest(staffPath("/review"), intern.reviewItemSchema.array());
export const getWorkFileUrlFromApi = (submissionId: string) =>
  downloadUrl(staffPath(`/submissions/${submissionId}/file`));
export const reviewSubmissionFromApi = (submissionId: string, input: intern.ReviewInput) =>
  apiRequest(
    staffPath(`/submissions/${submissionId}/review`),
    intern.taskDetailSchema,
    send("POST", input),
  );
export const replyToCheckinFromApi = (checkinId: string, body: string) =>
  apiRequest(
    staffPath(`/checkins/${checkinId}/replies`),
    intern.checkinSchema,
    send("POST", { body }),
  );
export const evaluateInternFromApi = (
  applicationId: string,
  kind: "midterm" | "final",
  input: intern.EvaluationInput,
) =>
  apiRequest(
    staffPath(`/interns/${applicationId}/evaluations/${kind}`),
    intern.evaluationsSchema,
    send("PUT", input),
  );
export const listResourcesFromApi = (programId: string) =>
  apiRequest(staffPath(`/${programId}/resources`), intern.resourceSchema.array());
export const saveResourceFromApi = (
  programId: string,
  input: intern.ResourceInput,
  resourceId?: string,
) =>
  apiRequest(
    staffPath(resourceId ? `/resources/${resourceId}` : `/${programId}/resources`),
    intern.resourceSchema,
    send(resourceId ? "PUT" : "POST", input),
  );
export async function deleteResourceFromApi(resourceId: string): Promise<void> {
  await apiRequest(staffPath(`/resources/${resourceId}`), z.undefined(), send("DELETE"));
}
export const getResourceFileUrlFromApi = (resourceId: string) =>
  downloadUrl(staffPath(`/resources/${resourceId}/file`));
export const requestResourceUploadFromApi = (
  programId: string,
  input: { content_type: string; size_bytes: number },
) =>
  apiRequest(
    staffPath(`/${programId}/resources/upload`),
    intern.uploadTicketSchema,
    send("POST", input),
  );
