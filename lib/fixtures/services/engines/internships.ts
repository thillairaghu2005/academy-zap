/**
 * Demo internship service: same shapes and access rules as `backend/internships`. State lives in
 * memory and resets on reload.
 *
 * Seed: one open program; demo@zapsters.dev has applied (shortlisted); intern@zapsters.dev is an
 * active intern with three tasks, one waiting for review; instructor@zapsters.dev mentors.
 */
import type {
  ApplicationPatch,
  ApplyInput,
  AssignInput,
  AssignResult,
  BulkMoved,
  Checkin,
  CheckinInput,
  Completion,
  DuplicateInput,
  EvaluationInput,
  EvaluationKind,
  Evaluations,
  InternDetail,
  InternRow,
  MyApplication,
  Person,
  Placement,
  Program,
  ProgramInput,
  Progress,
  PublicProgram,
  Resource,
  ResourceInput,
  ReviewInput,
  ReviewItem,
  Score,
  StaffApplication,
  StaffStage,
  Submission,
  SubmissionInput,
  Task,
  TaskDetail,
  Template,
  TemplateInput,
  Workspace,
} from "@/lib/contracts/internships";
import type { CertificateSummary } from "@/lib/contracts/content";
import type { BadgeVerifyResult } from "@/lib/contracts/index";
import type { SessionRole, SessionUser } from "@/lib/contracts/session";
import { logAudit, MOCK_ADMIN_USERS } from "@/lib/fixtures/seed/admin";
import { MOCK_COURSES_BY_ID } from "@/lib/fixtures/seed/courses";
import { MOCK_PROBLEMS_BY_ID } from "@/lib/fixtures/seed/judge";
import { MOCK_INSTRUCTOR, MOCK_INTERN, MOCK_LEARNER } from "@/lib/fixtures/seed/users";
import { listMyLearning } from "@/lib/fixtures/services/content";
import { MockDataError } from "@/lib/fixtures/services/errors";
import { delay, jitter } from "@/lib/fixtures/services/helpers";

import { listSubmissions as judgeRuns } from "./judge";

const DAY = 24 * 60 * 60 * 1000;
const STAFF: SessionRole[] = ["author", "admin", "super_admin"];

type ProgramRow = Omit<Program, "applicant_count" | "intern_count">;
type TemplateRow = TemplateInput & { id: string; program_id: string };
type ApplicationRow = Omit<
  StaffApplication,
  "program_title" | "role" | "starts_on" | "applicant" | "screening_problem_id" | "screening_score"
> & {
  user_id: string;
  resume_key: string;
  accepted_at: string | null;
  certificate_id: string | null;
};
type TaskRow = {
  id: string;
  application_id: string;
  template_id: string;
  due_on: string;
  status: Task["status"];
  submissions: (Submission & { file_key: string | null })[];
};
type ResourceRow = Resource & { program_id: string; file_key: string | null };
type CheckinRow = Checkin & { application_id: string };
type EvaluationRow = Evaluations["items"][number] & { application_id: string };

const nowIso = () => new Date().toISOString();
const isoDate = (offsetDays = 0) =>
  new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10);
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
let counter = 1;
const nextId = (prefix: string) => `${prefix}-${Date.now()}-${counter++}`;

const files = new Map<string, string>();
const certificates = new Map<string, BadgeVerifyResult>();

/** Keeps the chosen file for download during this visit. */
export function storeFile(file: Blob): string {
  const key = nextId("file");
  files.set(key, URL.createObjectURL(file));
  return key;
}

const fileUrl = (key: string): string => files.get(key) ?? "data:text/plain,Demo%20file";

/* ------------------------------------------------------------------ */
/*  Seed                                                               */
/* ------------------------------------------------------------------ */

const RUBRIC = [
  { name: "Code quality", max: 10 },
  { name: "Communication", max: 10 },
];

const programs: ProgramRow[] = [
  {
    id: "int-backend",
    title: "Winter backend cohort",
    role: "Backend engineering intern",
    summary: "Build and ship a small service with a mentor.",
    description: "Eight weeks on APIs, data modelling and tests, with a weekly check-in.",
    weekly_hours: 20,
    starts_on: isoDate(-14),
    ends_on: isoDate(42),
    apply_by: isoDate(20),
    seats: 3,
    stipend: null,
    skills: ["Python", "SQL", "Git"],
    milestones: ["Onboarding", "First service", "Final project"],
    mentor_ids: [MOCK_INSTRUCTOR.id],
    course_ids: [],
    screening_problem_id: "p-two-sum",
    screening_brief: "Solve Two Sum in Python. Your best run is your screening score.",
    status: "open",
    rubric: RUBRIC,
    min_checkins: 4,
    min_final_score: 60,
  },
];

const template = (id: string, fields: Partial<TemplateInput> & { title: string }): TemplateRow => ({
  id,
  program_id: "int-backend",
  brief: "",
  acceptance: [],
  priority: "medium",
  week: 1,
  milestone: "Onboarding",
  due_offset_days: 7,
  required: true,
  problem_id: null,
  rubric: RUBRIC,
  links: [],
  ...fields,
});

const templates: TemplateRow[] = [
  template("tpl-setup", {
    title: "Set up the repository",
    brief: "Create a repository with a README and a passing health check.",
    acceptance: ["README explains how to run it", "Health check returns 200"],
    links: [{ title: "Git handbook", url: "https://git-scm.com/book" }],
  }),
  template("tpl-algo", {
    title: "Warm-up problem",
    brief: "Solve the problem in the judge, then write up your approach.",
    problem_id: "p-two-sum",
    week: 2,
    due_offset_days: 13,
  }),
  template("tpl-api", {
    title: "Design the orders API",
    brief: "Propose endpoints, payloads and error cases.",
    priority: "high",
    week: 2,
    milestone: "First service",
    due_offset_days: 10,
  }),
];

const application = (
  id: string,
  user: SessionUser,
  fields: Partial<ApplicationRow>,
): ApplicationRow => ({
  id,
  program_id: "int-backend",
  user_id: user.id,
  stage: "applied",
  links: ["https://github.com/example"],
  note: "",
  next_step: "",
  next_step_at: null,
  applied_at: ago(5),
  updated_at: ago(2),
  rating: null,
  group: "",
  notes: [],
  resume_key: `seed-resume-${id}`,
  accepted_at: null,
  certificate_id: null,
  ...fields,
});

const applications: ApplicationRow[] = [
  application("app-demo", MOCK_LEARNER, {
    stage: "shortlisted",
    note: "I want to learn how real services are run.",
    next_step: "We will invite you to a short interview.",
    rating: 4,
    notes: [{ author_name: "Priya Nair", body: "Strong write-up.", created_at: ago(2) }],
  }),
  application("app-intern", MOCK_INTERN, {
    stage: "accepted",
    applied_at: ago(30),
    accepted_at: ago(18),
    group: "Team A",
    rating: 5,
  }),
];

const tasks: TaskRow[] = [
  {
    id: "task-setup",
    application_id: "app-intern",
    template_id: "tpl-setup",
    due_on: isoDate(-7),
    status: "done",
    submissions: [
      {
        id: "sub-setup",
        kind: "repo",
        url: "https://github.com/example/service",
        text: "",
        file_name: null,
        file_key: null,
        decision: "approved",
        feedback: "Clean start.",
        scores: [{ name: "Code quality", score: 8 }],
        reviewer_name: MOCK_INSTRUCTOR.display_name,
        created_at: ago(9),
        reviewed_at: ago(8),
      },
    ],
  },
  {
    id: "task-algo",
    application_id: "app-intern",
    template_id: "tpl-algo",
    due_on: isoDate(-1),
    status: "in_review",
    submissions: [
      {
        id: "sub-algo",
        kind: "writeup",
        url: null,
        text: "Used a hash map from value to index: one pass, O(n).",
        file_name: null,
        file_key: null,
        decision: null,
        feedback: "",
        scores: [],
        reviewer_name: null,
        created_at: ago(2),
        reviewed_at: null,
      },
    ],
  },
  {
    id: "task-api",
    application_id: "app-intern",
    template_id: "tpl-api",
    due_on: isoDate(-4),
    status: "todo",
    submissions: [],
  },
];

const resource = (id: string, fields: Partial<ResourceRow> & { title: string }): ResourceRow => ({
  id,
  program_id: "int-backend",
  kind: "link",
  body: "",
  url: null,
  file_name: null,
  file_key: null,
  course_id: null,
  week: 1,
  pinned: false,
  visible_from_week: null,
  published: true,
  application_id: null,
  group: "",
  created_at: ago(14),
  ...fields,
});

const resources: ResourceRow[] = [
  resource("res-welcome", {
    title: "Welcome to the cohort",
    kind: "announcement",
    body: "Post your first check-in by Friday.",
    pinned: true,
  }),
  resource("res-http", {
    title: "HTTP status codes",
    url: "https://developer.mozilla.org/docs/Web/HTTP/Status",
    week: 2,
  }),
  resource("res-final", {
    title: "Final project brief",
    kind: "doc",
    body: "Opens in week 6.",
    week: 6,
    visible_from_week: 6,
  }),
];

const checkins: CheckinRow[] = [
  {
    id: "chk-1",
    application_id: "app-intern",
    week: 1,
    done: "Set up the repository.",
    next: "Start the warm-up problem.",
    blockers: "",
    created_at: ago(8),
    replies: [
      {
        author_name: MOCK_INSTRUCTOR.display_name,
        staff: true,
        body: "Good pace.",
        created_at: ago(7),
      },
    ],
  },
];

const pct = (scores: { score: number; max: number }[]): number => {
  const total = scores.reduce((sum, s) => sum + s.max, 0);
  return total ? Math.round((scores.reduce((sum, s) => sum + s.score, 0) * 1000) / total) / 10 : 0;
};

const evaluations: EvaluationRow[] = [
  {
    application_id: "app-intern",
    kind: "midterm",
    scores: [
      { name: "Code quality", score: 8, max: 10 },
      { name: "Communication", score: 7, max: 10 },
    ],
    comment: "Solid. Ask for help earlier.",
    score_pct: 75,
    author_name: MOCK_INSTRUCTOR.display_name,
    updated_at: ago(1),
  },
];

/* ------------------------------------------------------------------ */
/*  Rules                                                              */
/* ------------------------------------------------------------------ */

const fail = (status: number, message: string): never => {
  throw new MockDataError("internship_error", message, status);
};

function find<T extends { id: string }>(rows: T[], id: string, what: string): T {
  return rows.find((row) => row.id === id) ?? fail(404, `${what} not found.`);
}

async function wait(): Promise<void> {
  await delay(jitter(180));
}

async function staff(actor: SessionUser): Promise<void> {
  await wait();
  if (!STAFF.includes(actor.role)) fail(403, "You do not have permission to perform this action.");
}

function audit(actor: SessionUser, action: string, entityId: string): void {
  logAudit({
    actor_id: actor.id,
    actor_name: actor.display_name,
    action: `internship.${action}`,
    entity: "internship",
    entity_id: entityId,
    detail: action,
  });
}

const person = (userId: string) => {
  const user = MOCK_ADMIN_USERS.find((u) => u.id === userId);
  return {
    id: userId,
    display_name: user?.display_name ?? "Demo user",
    email: user?.email ?? "",
  };
};

function requireHttp(url: string | null | undefined): void {
  if (url && !/^https?:\/\/[^\s/]+/i.test(url)) fail(422, "Links must start with http or https.");
}

const week = (program: ProgramRow): number =>
  Math.floor(Math.max(0, Date.now() - Date.parse(program.starts_on)) / DAY / 7) + 1;

const accepting = (program: ProgramRow): boolean =>
  program.status === "open" && (!program.apply_by || program.apply_by >= isoDate());

const internsOf = (programId: string) =>
  applications.filter((a) => a.program_id === programId && a.stage === "accepted");

function programRead(program: ProgramRow): Program {
  return structuredClone({
    ...program,
    applicant_count: applications.filter((a) => a.program_id === program.id).length,
    intern_count: internsOf(program.id).length,
  });
}

function publicProgram(program: ProgramRow): PublicProgram {
  const problem = program.screening_problem_id
    ? MOCK_PROBLEMS_BY_ID.get(program.screening_problem_id)
    : undefined;
  return structuredClone({
    id: program.id,
    title: program.title,
    role: program.role,
    summary: program.summary,
    description: program.description,
    weekly_hours: program.weekly_hours,
    starts_on: program.starts_on,
    ends_on: program.ends_on,
    apply_by: program.apply_by,
    seats: program.seats,
    stipend: program.stipend,
    skills: program.skills,
    milestones: program.milestones,
    seats_left: Math.max(0, program.seats - internsOf(program.id).length),
    courses: program.course_ids.flatMap((id) => {
      const course = MOCK_COURSES_BY_ID.get(id);
      return course ? [{ id, title: course.title }] : [];
    }),
    screening: problem
      ? { problem_id: problem.id, title: problem.title, brief: program.screening_brief }
      : null,
    accepting: accepting(program),
  });
}

async function bestRun(problemId: string, userId: string) {
  const runs = await judgeRuns(problemId, userId);
  if (runs.length === 0) return null;
  return {
    score: Math.max(
      ...runs.map((r) => Math.round((r.test_cases_passed * 100) / (r.test_cases_total || 1))),
    ),
    passed: runs.some((r) => r.verdict === "accepted"),
  };
}

async function myApplication(row: ApplicationRow): Promise<MyApplication> {
  const program = find(programs, row.program_id, "Program");
  const problemId = program.screening_problem_id;
  const best = problemId ? await bestRun(problemId, row.user_id) : null;
  return structuredClone({
    id: row.id,
    program_id: row.program_id,
    program_title: program.title,
    role: program.role,
    starts_on: program.starts_on,
    stage: row.stage,
    links: row.links,
    note: row.note,
    screening_problem_id: problemId,
    screening_score: best?.score ?? null,
    next_step: row.next_step,
    next_step_at: row.next_step_at,
    applied_at: row.applied_at,
    updated_at: row.updated_at,
  });
}

async function staffApplication(row: ApplicationRow): Promise<StaffApplication> {
  return structuredClone({
    ...(await myApplication(row)),
    applicant: person(row.user_id),
    rating: row.rating,
    group: row.group,
    notes: row.notes,
  });
}

function placement(actor: SessionUser, programId: string) {
  const app =
    applications.find(
      (a) => a.program_id === programId && a.user_id === actor.id && a.stage === "accepted",
    ) ?? fail(404, "Internship not found.");
  return { program: find(programs, programId, "Internship"), app };
}

const overdue = (task: TaskRow) =>
  task.due_on < isoDate() && task.status !== "done" && task.status !== "in_review";

function taskRead(row: TaskRow): Task {
  const t = find(templates, row.template_id, "Task");
  return {
    id: row.id,
    title: t.title,
    priority: t.priority,
    week: t.week,
    milestone: t.milestone,
    due_on: row.due_on,
    required: t.required,
    status: row.status,
    overdue: overdue(row),
    changes_requested:
      row.status !== "done" && row.submissions[0]?.decision === "changes_requested",
  };
}

async function taskDetail(row: TaskRow): Promise<TaskDetail> {
  const t = find(templates, row.template_id, "Task");
  const userId = find(applications, row.application_id, "Application").user_id;
  const best = t.problem_id ? await bestRun(t.problem_id, userId) : null;
  return structuredClone({
    ...taskRead(row),
    brief: t.brief,
    acceptance: t.acceptance,
    rubric: t.rubric,
    links: t.links,
    problem_id: t.problem_id,
    auto_check: t.problem_id
      ? { passed: best?.passed ?? false, best_score: best?.score ?? null }
      : null,
    submissions: row.submissions.map(({ file_key: _key, ...rest }) => rest),
  });
}

const tasksOf = (applicationId: string) =>
  tasks
    .filter((t) => t.application_id === applicationId)
    .sort((a, b) => a.due_on.localeCompare(b.due_on));

function visibleResources(program: ProgramRow, app: ApplicationRow): ResourceRow[] {
  return resources
    .filter(
      (r) =>
        r.program_id === program.id &&
        r.published &&
        (r.visible_from_week === null || r.visible_from_week <= week(program)) &&
        (r.application_id === null || r.application_id === app.id) &&
        (r.group === "" || r.group === app.group),
    )
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.week - a.week);
}

function resourceRead({ program_id: _p, file_key: _k, ...rest }: ResourceRow): Resource {
  return structuredClone(rest);
}

const checkinsOf = (applicationId: string): Checkin[] =>
  checkins
    .filter((c) => c.application_id === applicationId)
    .sort((a, b) => b.week - a.week)
    .map(({ application_id: _a, ...rest }) => structuredClone(rest));

function evaluationsOf(program: ProgramRow, applicationId: string): Evaluations {
  return structuredClone({
    rubric: program.rubric,
    items: evaluations
      .filter((e) => e.application_id === applicationId)
      .map(({ application_id: _a, ...rest }) => rest),
  });
}

const finalScore = (applicationId: string): number | null =>
  evaluations.find((e) => e.application_id === applicationId && e.kind === "final")?.score_pct ??
  null;

function progress(program: ProgramRow, app: ApplicationRow): Progress {
  const mine = tasksOf(app.id);
  const sent = checkinsOf(app.id);
  const done = mine.filter((t) => t.status === "done").length;
  const late = mine.filter(overdue).length;
  const last = sent.map((c) => c.created_at).sort().at(-1) ?? null;
  const heardFrom = [program.starts_on, last ?? app.accepted_at ?? app.applied_at]
    .map((value) => value.slice(0, 10))
    .sort()
    .at(-1)!;
  const silent = isoDate() <= program.ends_on && heardFrom < isoDate(-10);
  return {
    tasks_total: mine.length,
    tasks_done: done,
    percent: mine.length ? Math.round((done * 100) / mine.length) : 0,
    overdue: late,
    checkins: sent.length,
    last_checkin_at: last,
    at_risk: !app.certificate_id && (late >= 2 || silent),
  };
}

/** Issues the certificate the first time every rule is met, like the backend. */
async function completionOf(program: ProgramRow, app: ApplicationRow): Promise<Completion> {
  const required = tasksOf(app.id).filter(
    (t) => find(templates, t.template_id, "Task").required,
  );
  const approved = required.filter((t) => t.status === "done").length;
  const sent = checkinsOf(app.id).length;
  const score = finalScore(app.id);
  const learning = program.course_ids.length ? await listMyLearning(app.user_id) : [];
  const finished = program.course_ids.filter((id) =>
    learning.some((i) => i.course.id === id && i.enrollment.status === "completed"),
  ).length;
  const requirements: Completion["requirements"] = [
    {
      key: "tasks",
      label: "Required tasks approved",
      met: required.length > 0 && approved === required.length,
      detail: `${approved} of ${required.length}`,
    },
    {
      key: "checkins",
      label: "Weekly check-ins",
      met: sent >= program.min_checkins,
      detail: `${sent} of ${program.min_checkins}`,
    },
    {
      key: "final",
      label: "Final evaluation score",
      met: score !== null && score >= program.min_final_score,
      detail:
        score === null ? "Not evaluated yet" : `${score}% (needs ${program.min_final_score}%)`,
    },
  ];
  if (program.course_ids.length) {
    requirements.push({
      key: "courses",
      label: "Required courses finished",
      met: finished === program.course_ids.length,
      detail: `${finished} of ${program.course_ids.length}`,
    });
  }
  const name = person(app.user_id).display_name;
  if (!app.certificate_id && requirements.every((r) => r.met)) {
    const id = `demo-internship-${app.id}`;
    certificates.set(id, {
      credential_id: id,
      badge_name: `Internship completion: ${program.title}`,
      issuer: "Zapsters",
      subject: { user_id: app.user_id, display_name: name },
      claim: { category: "internship", earned_at: nowIso(), level: 1, rank_name: "Initiate" },
      signature: "ed25519:demo",
      status: "verified",
      note: "Demo certificate: issued after the internship's completion rules were met.",
    });
    app.certificate_id = id;
  }
  const issued = app.certificate_id ? certificates.get(app.certificate_id) : undefined;
  return {
    complete: Boolean(issued),
    requirements,
    certificate: issued
      ? {
          credential_id: issued.credential_id,
          issued_at: issued.claim.earned_at,
          status: issued.status,
        }
      : null,
    intern_name: name,
    program_title: program.title,
    role: program.role,
    starts_on: program.starts_on,
    ends_on: program.ends_on,
    final_score: score,
  };
}

export function listCertificates(userId: string): CertificateSummary[] {
  return [...certificates.values()]
    .filter((c) => c.subject.user_id === userId)
    .map((c) => ({
      credential_id: c.credential_id,
      course_id: null,
      course_title: c.badge_name,
      issued_at: c.claim.earned_at,
      status: c.status,
    }));
}

export function verifyCertificate(credentialId: string): BadgeVerifyResult | null {
  return certificates.get(credentialId) ?? null;
}

function rubricScores(scores: Score[], rubric: ProgramRow["rubric"], complete: boolean) {
  const limits = new Map(rubric.map((r) => [r.name, r.max]));
  const names = new Set(scores.map((s) => s.name));
  if (
    names.size !== scores.length ||
    scores.some((s) => s.score < 0 || s.score > (limits.get(s.name) ?? -1))
  ) {
    fail(422, "Those scores do not match the rubric.");
  }
  if (complete && names.size !== limits.size) fail(422, "Score every criterion of the rubric.");
  return scores.map((s) => ({ ...s, max: limits.get(s.name)! }));
}

function saveEvaluation(
  actor: SessionUser,
  program: ProgramRow,
  app: ApplicationRow,
  kind: EvaluationKind,
  input: EvaluationInput,
): void {
  const scores = rubricScores(input.scores, program.rubric, true);
  const row: EvaluationRow = {
    application_id: app.id,
    kind,
    scores,
    comment: input.comment ?? "",
    score_pct: pct(scores),
    author_name: actor.display_name,
    updated_at: nowIso(),
  };
  const index = evaluations.findIndex((e) => e.application_id === app.id && e.kind === kind);
  if (index < 0) evaluations.push(row);
  else evaluations[index] = row;
}

/* ------------------------------------------------------------------ */
/*  Public and applicant                                               */
/* ------------------------------------------------------------------ */

export async function listOpenInternships(): Promise<PublicProgram[]> {
  await wait();
  return programs.filter((p) => p.status === "open").map(publicProgram);
}

export async function getInternship(programId: string): Promise<PublicProgram> {
  await wait();
  const program = find(programs, programId, "Internship");
  if (program.status === "draft") fail(404, "Internship not found.");
  return publicProgram(program);
}

export async function apply(
  actor: SessionUser,
  programId: string,
  input: ApplyInput,
): Promise<MyApplication> {
  await wait();
  const program = find(programs, programId, "Internship");
  if (!accepting(program)) fail(409, "This internship is not taking applications.");
  if (!files.has(input.resume_key)) fail(422, "The file has not been uploaded.");
  if (input.links.length > 5) fail(422, "Add at most five links.");
  input.links.forEach(requireHttp);
  if (applications.some((a) => a.program_id === programId && a.user_id === actor.id)) {
    fail(409, "You have already applied to this internship.");
  }
  const row = application(nextId("app"), actor, {
    program_id: programId,
    resume_key: input.resume_key,
    links: input.links,
    note: input.note ?? "",
    applied_at: nowIso(),
    updated_at: nowIso(),
  });
  applications.push(row);
  return myApplication(row);
}

export async function listMyApplications(actor: SessionUser): Promise<MyApplication[]> {
  await wait();
  return Promise.all(applications.filter((a) => a.user_id === actor.id).map(myApplication));
}

function own(actor: SessionUser, applicationId: string): ApplicationRow {
  const row = find(applications, applicationId, "Application");
  if (row.user_id !== actor.id) fail(404, "Application not found.");
  return row;
}

export async function getMyResumeUrl(actor: SessionUser, applicationId: string): Promise<string> {
  await wait();
  return fileUrl(own(actor, applicationId).resume_key);
}

export async function acceptOffer(
  actor: SessionUser,
  applicationId: string,
): Promise<MyApplication> {
  await wait();
  const row = own(actor, applicationId);
  if (row.stage !== "offer") fail(409, "There is no offer to accept.");
  const program = find(programs, row.program_id, "Program");
  if (internsOf(program.id).length >= program.seats) {
    fail(409, "All seats of this internship are taken.");
  }
  row.stage = "accepted";
  row.accepted_at = row.updated_at = nowIso();
  const user = MOCK_ADMIN_USERS.find((u) => u.id === actor.id);
  if (user?.role === "student") user.role = "intern";
  return myApplication(row);
}

/* ------------------------------------------------------------------ */
/*  Intern                                                             */
/* ------------------------------------------------------------------ */

const placementRead = (program: ProgramRow, app: ApplicationRow): Placement => ({
  program_id: program.id,
  application_id: app.id,
  title: program.title,
  role: program.role,
  starts_on: program.starts_on,
  ends_on: program.ends_on,
});

export async function listMyInternships(actor: SessionUser): Promise<Placement[]> {
  await wait();
  return applications
    .filter((a) => a.user_id === actor.id && a.stage === "accepted")
    .map((a) => placementRead(find(programs, a.program_id, "Program"), a));
}

export async function getWorkspace(actor: SessionUser, programId: string): Promise<Workspace> {
  await wait();
  const { program, app } = placement(actor, programId);
  await completionOf(program, app);
  return {
    ...placementRead(program, app),
    weekly_hours: program.weekly_hours,
    milestones: [...program.milestones],
    week: week(program),
    mentors: program.mentor_ids.map((id) => {
      const { display_name } = person(id);
      return { id, display_name };
    }),
    progress: progress(program, app),
    tasks: tasksOf(app.id).map(taskRead),
    announcements: visibleResources(program, app)
      .filter((r) => r.kind === "announcement")
      .map(resourceRead),
  };
}

function ownTask(actor: SessionUser, programId: string, taskId: string): TaskRow {
  const { app } = placement(actor, programId);
  const task = find(tasks, taskId, "Task");
  if (task.application_id !== app.id) fail(404, "Task not found.");
  return task;
}

export async function getTask(
  actor: SessionUser,
  programId: string,
  taskId: string,
): Promise<TaskDetail> {
  await wait();
  return taskDetail(ownTask(actor, programId, taskId));
}

function requireOpen(task: TaskRow): void {
  if (task.status !== "todo" && task.status !== "in_progress") {
    fail(409, "This task is already in review or done.");
  }
}

export async function moveTask(
  actor: SessionUser,
  programId: string,
  taskId: string,
  status: "todo" | "in_progress",
): Promise<TaskDetail> {
  await wait();
  const task = ownTask(actor, programId, taskId);
  requireOpen(task);
  task.status = status;
  return taskDetail(task);
}

export async function submitTask(
  actor: SessionUser,
  programId: string,
  taskId: string,
  input: SubmissionInput,
): Promise<TaskDetail> {
  await wait();
  const task = ownTask(actor, programId, taskId);
  requireOpen(task);
  const link = input.kind === "repo" || input.kind === "url";
  const content = link ? input.url : input.kind === "file" ? input.file_key : input.text?.trim();
  if (!content) fail(422, "Add something to submit.");
  if (link) requireHttp(input.url);
  if (input.kind === "file" && !files.has(input.file_key ?? "")) {
    fail(422, "The file has not been uploaded.");
  }
  task.submissions.unshift({
    id: nextId("sub"),
    kind: input.kind,
    url: link ? input.url! : null,
    text: input.text ?? "",
    file_key: input.kind === "file" ? input.file_key! : null,
    file_name: input.kind === "file" ? (input.file_name ?? "file") : null,
    decision: null,
    feedback: "",
    scores: [],
    reviewer_name: null,
    created_at: nowIso(),
    reviewed_at: null,
  });
  task.status = "in_review";
  return taskDetail(task);
}

function workFile(task: TaskRow, submissionId: string): string {
  const key = find(task.submissions, submissionId, "Submission").file_key;
  return key ? fileUrl(key) : fail(404, "File not found.");
}

export async function getMyWorkFileUrl(
  actor: SessionUser,
  programId: string,
  taskId: string,
  submissionId: string,
): Promise<string> {
  await wait();
  return workFile(ownTask(actor, programId, taskId), submissionId);
}

export async function listMyResources(actor: SessionUser, programId: string): Promise<Resource[]> {
  await wait();
  const { program, app } = placement(actor, programId);
  return visibleResources(program, app).map(resourceRead);
}

export async function getMyResourceFileUrl(
  actor: SessionUser,
  programId: string,
  resourceId: string,
): Promise<string> {
  await wait();
  const { program, app } = placement(actor, programId);
  const row = find(visibleResources(program, app), resourceId, "Resource");
  return row.file_key ? fileUrl(row.file_key) : fail(404, "File not found.");
}

export async function listMyCheckins(actor: SessionUser, programId: string): Promise<Checkin[]> {
  await wait();
  return checkinsOf(placement(actor, programId).app.id);
}

export async function addCheckin(
  actor: SessionUser,
  programId: string,
  input: CheckinInput,
): Promise<Checkin[]> {
  await wait();
  const { program, app } = placement(actor, programId);
  if (!input.done.trim() || !input.next.trim()) fail(422, "Say what you did and what is next.");
  if (checkins.some((c) => c.application_id === app.id && c.week === week(program))) {
    fail(409, "You have already checked in this week.");
  }
  checkins.push({
    id: nextId("chk"),
    application_id: app.id,
    week: week(program),
    done: input.done,
    next: input.next,
    blockers: input.blockers ?? "",
    created_at: nowIso(),
    replies: [],
  });
  await completionOf(program, app);
  return checkinsOf(app.id);
}

function addReply(actor: SessionUser, row: CheckinRow, body: string, isStaff: boolean): void {
  if (!body.trim()) fail(422, "Write a reply.");
  row.replies.push({
    author_name: actor.display_name,
    staff: isStaff,
    body,
    created_at: nowIso(),
  });
}

export async function replyToMyCheckin(
  actor: SessionUser,
  programId: string,
  checkinId: string,
  body: string,
): Promise<Checkin[]> {
  await wait();
  const { app } = placement(actor, programId);
  const row = find(checkins, checkinId, "Check-in");
  if (row.application_id !== app.id) fail(404, "Check-in not found.");
  addReply(actor, row, body, false);
  return checkinsOf(app.id);
}

export async function getMyEvaluations(
  actor: SessionUser,
  programId: string,
): Promise<Evaluations> {
  await wait();
  const { program, app } = placement(actor, programId);
  return evaluationsOf(program, app.id);
}

export async function saveSelfReview(
  actor: SessionUser,
  programId: string,
  input: EvaluationInput,
): Promise<Evaluations> {
  await wait();
  const { program, app } = placement(actor, programId);
  saveEvaluation(actor, program, app, "self", input);
  return evaluationsOf(program, app.id);
}

export async function getMyCompletion(
  actor: SessionUser,
  programId: string,
): Promise<Completion> {
  await wait();
  const { program, app } = placement(actor, programId);
  return completionOf(program, app);
}

/* ------------------------------------------------------------------ */
/*  Staff                                                              */
/* ------------------------------------------------------------------ */

export async function listStaffMembers(actor: SessionUser): Promise<Person[]> {
  await staff(actor);
  return MOCK_ADMIN_USERS.filter((u) => STAFF.includes(u.role)).map((u) => ({
    id: u.id,
    display_name: u.display_name,
  }));
}

export async function listPrograms(actor: SessionUser): Promise<Program[]> {
  await staff(actor);
  return programs.map(programRead);
}

export async function getProgram(actor: SessionUser, programId: string): Promise<Program> {
  await staff(actor);
  return programRead(find(programs, programId, "Program"));
}

export async function saveProgram(
  actor: SessionUser,
  input: ProgramInput,
  programId?: string,
): Promise<Program> {
  await staff(actor);
  if (!input.title.trim() || !input.role.trim()) fail(422, "A program needs a title and a role.");
  if (input.ends_on < input.starts_on) fail(422, "The end date is before the start date.");
  if (input.screening_problem_id && !MOCK_PROBLEMS_BY_ID.has(input.screening_problem_id)) {
    fail(422, "Choose a published, free judge problem.");
  }
  let row: ProgramRow;
  if (programId) {
    row = Object.assign(find(programs, programId, "Program"), structuredClone(input));
  } else {
    row = { ...structuredClone(input), id: nextId("int") };
    programs.push(row);
  }
  audit(actor, programId ? "program.update" : "program.create", row.id);
  return programRead(row);
}

export async function duplicateProgram(
  actor: SessionUser,
  programId: string,
  input: DuplicateInput,
): Promise<Program> {
  await staff(actor);
  const source = find(programs, programId, "Program");
  if (input.ends_on < input.starts_on) fail(422, "The end date is before the start date.");
  const copy: ProgramRow = {
    ...structuredClone(source),
    ...input,
    id: nextId("int"),
    status: "draft",
    apply_by: null,
  };
  programs.push(copy);
  for (const row of templates.filter((t) => t.program_id === programId)) {
    templates.push({ ...structuredClone(row), id: nextId("tpl"), program_id: copy.id });
  }
  const shared = resources.filter(
    (r) =>
      r.program_id === programId && !r.application_id && !r.group && r.kind !== "announcement",
  );
  for (const row of shared) resources.push({ ...row, id: nextId("res"), program_id: copy.id });
  audit(actor, "program.duplicate", copy.id);
  return programRead(copy);
}

export async function listApplications(
  actor: SessionUser,
  programId: string,
): Promise<StaffApplication[]> {
  await staff(actor);
  find(programs, programId, "Program");
  return Promise.all(
    applications.filter((a) => a.program_id === programId).map(staffApplication),
  );
}

export async function updateApplication(
  actor: SessionUser,
  applicationId: string,
  patch: ApplicationPatch,
): Promise<StaffApplication> {
  await staff(actor);
  const row = find(applications, applicationId, "Application");
  if (patch.stage && row.stage === "accepted") {
    fail(409, "This person has already accepted the offer.");
  }
  Object.assign(row, patch, { updated_at: nowIso() });
  audit(actor, "application.update", row.id);
  return staffApplication(row);
}

export async function addApplicationNote(
  actor: SessionUser,
  applicationId: string,
  body: string,
): Promise<StaffApplication> {
  await staff(actor);
  const row = find(applications, applicationId, "Application");
  if (!body.trim()) fail(422, "Write a note.");
  row.notes.push({ author_name: actor.display_name, body, created_at: nowIso() });
  audit(actor, "application.note", row.id);
  return staffApplication(row);
}

export async function bulkMoveApplications(
  actor: SessionUser,
  programId: string,
  applicationIds: string[],
  stage: StaffStage,
): Promise<BulkMoved> {
  await staff(actor);
  const moved = applications.filter(
    (a) => a.program_id === programId && applicationIds.includes(a.id) && a.stage !== "accepted",
  );
  for (const row of moved) Object.assign(row, { stage, updated_at: nowIso() });
  audit(actor, "application.bulk", programId);
  return { updated: moved.length, skipped: new Set(applicationIds).size - moved.length };
}

export async function getResumeUrl(actor: SessionUser, applicationId: string): Promise<string> {
  await staff(actor);
  return fileUrl(find(applications, applicationId, "Application").resume_key);
}

async function internRow(program: ProgramRow, app: ApplicationRow): Promise<InternRow> {
  await completionOf(program, app);
  return {
    application_id: app.id,
    intern: person(app.user_id),
    group: app.group,
    progress: progress(program, app),
    final_score: finalScore(app.id),
    certificate_id: app.certificate_id,
  };
}

export async function listInterns(actor: SessionUser, programId: string): Promise<InternRow[]> {
  await staff(actor);
  const program = find(programs, programId, "Program");
  return Promise.all(internsOf(programId).map((a) => internRow(program, a)));
}

function intern(applicationId: string) {
  const app = find(applications, applicationId, "Intern");
  if (app.stage !== "accepted") fail(404, "Intern not found.");
  return { app, program: find(programs, app.program_id, "Program") };
}

export async function getIntern(
  actor: SessionUser,
  applicationId: string,
): Promise<InternDetail> {
  await staff(actor);
  const { app, program } = intern(applicationId);
  return {
    ...(await internRow(program, app)),
    program_id: program.id,
    tasks: await Promise.all(tasksOf(app.id).map(taskDetail)),
    checkins: checkinsOf(app.id),
    evaluations: evaluationsOf(program, app.id),
    completion: await completionOf(program, app),
  };
}

function templateRead({ program_id: _p, ...row }: TemplateRow): Template {
  return structuredClone({
    ...row,
    assigned_count: tasks.filter((t) => t.template_id === row.id).length,
  });
}

export async function listTemplates(actor: SessionUser, programId: string): Promise<Template[]> {
  await staff(actor);
  return templates
    .filter((t) => t.program_id === programId)
    .sort((a, b) => a.week - b.week || a.title.localeCompare(b.title))
    .map(templateRead);
}

export async function saveTemplate(
  actor: SessionUser,
  programId: string,
  input: TemplateInput,
  templateId?: string,
): Promise<Template> {
  await staff(actor);
  if (!input.title.trim()) fail(422, "A task needs a title.");
  input.links.forEach((link) => requireHttp(link.url));
  let row: TemplateRow;
  if (templateId) {
    row = Object.assign(find(templates, templateId, "Template"), structuredClone(input));
  } else {
    row = { ...structuredClone(input), id: nextId("tpl"), program_id: programId };
    templates.push(row);
  }
  audit(actor, templateId ? "template.update" : "template.create", row.id);
  return templateRead(row);
}

export async function deleteTemplate(actor: SessionUser, templateId: string): Promise<void> {
  await staff(actor);
  const row = find(templates, templateId, "Template");
  if (tasks.some((t) => t.template_id === templateId)) {
    fail(409, "This task is assigned to interns.");
  }
  templates.splice(templates.indexOf(row), 1);
  audit(actor, "template.delete", templateId);
}

export async function assignTasks(
  actor: SessionUser,
  programId: string,
  input: AssignInput,
): Promise<AssignResult> {
  await staff(actor);
  const program = find(programs, programId, "Program");
  const { application_ids: ids = [], group = "", cohort = false } = input;
  if ([ids.length > 0, group !== "", cohort].filter(Boolean).length !== 1) {
    fail(422, "Choose interns, one group, or the whole cohort.");
  }
  const chosen = templates.filter(
    (t) => t.program_id === programId && input.template_ids.includes(t.id),
  );
  let interns = internsOf(programId);
  if (ids.length) {
    interns = interns.filter((a) => ids.includes(a.id));
    if (interns.length !== new Set(ids).size) {
      fail(422, "Some of those people are not interns of this program.");
    }
  } else if (group) {
    interns = interns.filter((a) => a.group === group);
  }
  if (chosen.length !== new Set(input.template_ids).size || interns.length === 0) {
    fail(422, "There is nothing to assign.");
  }
  const start = Date.parse(input.start_on ?? program.starts_on);
  let assigned = 0;
  for (const app of interns) {
    for (const t of chosen) {
      if (tasks.some((x) => x.application_id === app.id && x.template_id === t.id)) continue;
      tasks.push({
        id: nextId("task"),
        application_id: app.id,
        template_id: t.id,
        due_on: new Date(start + t.due_offset_days * DAY).toISOString().slice(0, 10),
        status: "todo",
        submissions: [],
      });
      assigned += 1;
    }
  }
  audit(actor, "assign", programId);
  return { assigned, skipped: interns.length * chosen.length - assigned };
}

export async function listReviewQueue(actor: SessionUser): Promise<ReviewItem[]> {
  await staff(actor);
  const waiting = tasks
    .filter((t) => t.status === "in_review")
    .sort((a, b) => a.submissions[0]!.created_at.localeCompare(b.submissions[0]!.created_at));
  return Promise.all(
    waiting.map(async (task) => {
      const app = find(applications, task.application_id, "Application");
      const program = find(programs, app.program_id, "Program");
      return {
        program_id: program.id,
        program_title: program.title,
        application_id: app.id,
        intern_name: person(app.user_id).display_name,
        task: await taskDetail(task),
      };
    }),
  );
}

function bySubmission(submissionId: string): TaskRow {
  return (
    tasks.find((t) => t.submissions.some((s) => s.id === submissionId)) ??
    fail(404, "Submission not found.")
  );
}

export async function getWorkFileUrl(actor: SessionUser, submissionId: string): Promise<string> {
  await staff(actor);
  return workFile(bySubmission(submissionId), submissionId);
}

export async function reviewSubmission(
  actor: SessionUser,
  submissionId: string,
  input: ReviewInput,
): Promise<TaskDetail> {
  await staff(actor);
  const task = bySubmission(submissionId);
  const submission = find(task.submissions, submissionId, "Submission");
  if (submission.decision || task.status !== "in_review") {
    fail(409, "This submission has already been reviewed.");
  }
  const { app, program } = intern(task.application_id);
  if (app.user_id === actor.id) fail(409, "Someone else has to review your own work.");
  const rubric = find(templates, task.template_id, "Task").rubric;
  const scores = rubricScores(input.scores ?? [], rubric, false);
  Object.assign(submission, {
    decision: input.decision,
    feedback: input.feedback ?? "",
    scores: scores.map(({ name, score }) => ({ name, score })),
    reviewer_name: actor.display_name,
    reviewed_at: nowIso(),
  });
  task.status = input.decision === "approved" ? "done" : "in_progress";
  audit(actor, "review", submissionId);
  await completionOf(program, app);
  return taskDetail(task);
}

export async function replyToCheckin(
  actor: SessionUser,
  checkinId: string,
  body: string,
): Promise<Checkin> {
  await staff(actor);
  const row = find(checkins, checkinId, "Check-in");
  addReply(actor, row, body, true);
  audit(actor, "checkin.reply", checkinId);
  const { application_id: _a, ...rest } = row;
  return structuredClone(rest);
}

export async function evaluateIntern(
  actor: SessionUser,
  applicationId: string,
  kind: "midterm" | "final",
  input: EvaluationInput,
): Promise<Evaluations> {
  await staff(actor);
  const { app, program } = intern(applicationId);
  if (app.user_id === actor.id) fail(409, "Someone else has to evaluate you.");
  saveEvaluation(actor, program, app, kind, input);
  audit(actor, `evaluate.${kind}`, applicationId);
  await completionOf(program, app);
  return evaluationsOf(program, app.id);
}

export async function listResources(actor: SessionUser, programId: string): Promise<Resource[]> {
  await staff(actor);
  return resources
    .filter((r) => r.program_id === programId)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.week - a.week)
    .map(resourceRead);
}

export async function saveResource(
  actor: SessionUser,
  programId: string,
  input: ResourceInput,
  resourceId?: string,
): Promise<Resource> {
  await staff(actor);
  const existing = resourceId ? find(resources, resourceId, "Resource") : undefined;
  if (!input.title.trim()) fail(422, "A resource needs a title.");
  requireHttp(input.url);
  if ((input.kind === "link" || input.kind === "recording") && !input.url) {
    fail(422, "Add the link.");
  }
  if (input.kind === "course" && !MOCK_COURSES_BY_ID.has(input.course_id ?? "")) {
    fail(422, "Choose a course.");
  }
  const isFile = input.kind === "file";
  const fileKey = isFile ? (input.file_key ?? existing?.file_key ?? null) : null;
  if (isFile && !fileKey) fail(422, "Upload the file first.");
  const row = resource(existing?.id ?? nextId("res"), {
    ...input,
    program_id: existing?.program_id ?? programId,
    created_at: existing?.created_at ?? nowIso(),
    file_key: fileKey,
    file_name: isFile ? (input.file_name ?? existing?.file_name ?? "file") : null,
  });
  if (existing) resources[resources.indexOf(existing)] = row;
  else resources.push(row);
  audit(actor, existing ? "resource.update" : "resource.create", row.id);
  return resourceRead(row);
}

export async function deleteResource(actor: SessionUser, resourceId: string): Promise<void> {
  await staff(actor);
  resources.splice(resources.indexOf(find(resources, resourceId, "Resource")), 1);
  audit(actor, "resource.delete", resourceId);
}

export async function getResourceFileUrl(
  actor: SessionUser,
  resourceId: string,
): Promise<string> {
  await staff(actor);
  const row = find(resources, resourceId, "Resource");
  return row.file_key ? fileUrl(row.file_key) : fail(404, "File not found.");
}
