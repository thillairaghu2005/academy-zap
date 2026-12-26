/**
 * Internship contracts — mirror of `backend/platform_core/contracts/internships.py`.
 * Responses are zod schemas (the API client parses them); inputs are plain types.
 */
import { z } from "zod";

export const APPLICATION_STAGES = [
  "applied",
  "shortlisted",
  "interview",
  "offer",
  "accepted",
  "rejected",
] as const;
export type ApplicationStage = (typeof APPLICATION_STAGES)[number];
/** `accepted` is only ever set by the applicant. */
export type StaffStage = Exclude<ApplicationStage, "accepted">;
export type TaskStatus = "todo" | "in_progress" | "in_review" | "done";
export type TaskPriority = "low" | "medium" | "high";
export type SubmissionKind = "repo" | "file" | "url" | "writeup";
export type Decision = "approved" | "changes_requested";
export type ResourceKind = "doc" | "file" | "link" | "recording" | "course" | "announcement";
export type EvaluationKind = "midterm" | "final" | "self";

export const RESUME_MAX_BYTES = 5 * 1024 ** 2;
export const WORK_MAX_BYTES = 20 * 1024 ** 2;
export const WORK_TYPES = [
  "application/pdf",
  "application/zip",
  "image/png",
  "image/jpeg",
  "text/plain",
];

const stage = z.enum(APPLICATION_STAGES);
const priority = z.enum(["low", "medium", "high"]);
const kind = z.enum(["repo", "file", "url", "writeup"]);
const resourceKind = z.enum(["doc", "file", "link", "recording", "course", "announcement"]);
const text = z.string();
const maybe = z.string().nullable();
const num = z.number();

const person = z.object({ id: text, display_name: text });
const applicant = person.extend({ email: text });
const criterion = z.object({ name: text, max: num });
const score = z.object({ name: text, score: num });
const link = z.object({ title: text, url: text });

export const personSchema = person;
export const downloadSchema = z.object({ url: text });
export const uploadTicketSchema = z.object({
  url: text,
  fields: z.record(z.string(), text),
  key: text,
});

const programInput = z.object({
  title: text,
  role: text,
  summary: text,
  description: text,
  weekly_hours: num,
  starts_on: text,
  ends_on: text,
  apply_by: maybe,
  seats: num,
  /** null means unpaid. Display text only. */
  stipend: maybe,
  skills: z.array(text),
  milestones: z.array(text),
  mentor_ids: z.array(text),
  course_ids: z.array(text),
  screening_problem_id: maybe,
  screening_brief: text,
  status: z.enum(["draft", "open", "closed"]),
  rubric: z.array(criterion),
  min_checkins: num,
  min_final_score: num,
});

export const programSchema = programInput.extend({
  id: text,
  applicant_count: num,
  intern_count: num,
});

export const publicProgramSchema = programInput
  .pick({
    title: true,
    role: true,
    summary: true,
    description: true,
    weekly_hours: true,
    starts_on: true,
    ends_on: true,
    apply_by: true,
    seats: true,
    stipend: true,
    skills: true,
    milestones: true,
  })
  .extend({
    id: text,
    seats_left: num,
    courses: z.array(z.object({ id: text, title: text })),
    screening: z.object({ problem_id: text, title: text, brief: text }).nullable(),
    accepting: z.boolean(),
  });

export const myApplicationSchema = z.object({
  id: text,
  program_id: text,
  program_title: text,
  role: text,
  starts_on: text,
  stage,
  links: z.array(text),
  note: text,
  screening_problem_id: maybe,
  /** Best % of hidden tests passed on the screening problem; null before any graded run. */
  screening_score: num.nullable(),
  next_step: text,
  next_step_at: maybe,
  applied_at: text,
  updated_at: text,
});

export const staffApplicationSchema = myApplicationSchema.extend({
  applicant,
  rating: num.nullable(),
  group: text,
  notes: z.array(z.object({ author_name: text, body: text, created_at: text })),
});

export const bulkMovedSchema = z.object({ updated: num, skipped: num });

const templateInput = z.object({
  title: text,
  brief: text,
  acceptance: z.array(text),
  priority,
  week: num,
  milestone: text,
  due_offset_days: num,
  required: z.boolean(),
  problem_id: maybe,
  rubric: z.array(criterion),
  links: z.array(link),
});
export const templateSchema = templateInput.extend({ id: text, assigned_count: num });
export const assignResultSchema = z.object({ assigned: num, skipped: num });

export const taskSchema = z.object({
  id: text,
  title: text,
  priority,
  week: num,
  milestone: text,
  due_on: text,
  required: z.boolean(),
  status: z.enum(["todo", "in_progress", "in_review", "done"]),
  overdue: z.boolean(),
  changes_requested: z.boolean(),
});

const submission = z.object({
  id: text,
  kind,
  url: maybe,
  text,
  file_name: maybe,
  decision: z.enum(["approved", "changes_requested"]).nullable(),
  feedback: text,
  scores: z.array(score),
  reviewer_name: maybe,
  created_at: text,
  reviewed_at: maybe,
});

export const taskDetailSchema = taskSchema.extend({
  brief: text,
  acceptance: z.array(text),
  rubric: z.array(criterion),
  links: z.array(link),
  problem_id: maybe,
  auto_check: z.object({ passed: z.boolean(), best_score: num.nullable() }).nullable(),
  /** Newest first. */
  submissions: z.array(submission),
});

export const reviewItemSchema = z.object({
  program_id: text,
  program_title: text,
  application_id: text,
  intern_name: text,
  task: taskDetailSchema,
});

export const resourceSchema = z.object({
  id: text,
  title: text,
  kind: resourceKind,
  body: text,
  url: maybe,
  file_name: maybe,
  course_id: maybe,
  week: num,
  pinned: z.boolean(),
  visible_from_week: num.nullable(),
  published: z.boolean(),
  application_id: maybe,
  group: text,
  created_at: text,
});

export const checkinSchema = z.object({
  id: text,
  week: num,
  done: text,
  next: text,
  blockers: text,
  created_at: text,
  replies: z.array(
    z.object({ author_name: text, staff: z.boolean(), body: text, created_at: text }),
  ),
});

export const evaluationsSchema = z.object({
  rubric: z.array(criterion),
  items: z.array(
    z.object({
      kind: z.enum(["midterm", "final", "self"]),
      scores: z.array(score.extend({ max: num })),
      comment: text,
      score_pct: num,
      author_name: text,
      updated_at: text,
    }),
  ),
});

export const completionSchema = z.object({
  complete: z.boolean(),
  requirements: z.array(
    z.object({
      key: z.enum(["tasks", "checkins", "final", "courses"]),
      label: text,
      met: z.boolean(),
      detail: text,
    }),
  ),
  certificate: z.object({ credential_id: text, issued_at: text, status: text }).nullable(),
  intern_name: text,
  program_title: text,
  role: text,
  starts_on: text,
  ends_on: text,
  final_score: num.nullable(),
});

const progress = z.object({
  tasks_total: num,
  tasks_done: num,
  percent: num,
  overdue: num,
  checkins: num,
  last_checkin_at: maybe,
  at_risk: z.boolean(),
});

export const placementSchema = z.object({
  program_id: text,
  application_id: text,
  title: text,
  role: text,
  starts_on: text,
  ends_on: text,
});

export const workspaceSchema = placementSchema.extend({
  weekly_hours: num,
  milestones: z.array(text),
  week: num,
  mentors: z.array(person),
  progress,
  tasks: z.array(taskSchema),
  announcements: z.array(resourceSchema),
});

export const internRowSchema = z.object({
  application_id: text,
  intern: applicant,
  group: text,
  progress,
  final_score: num.nullable(),
  certificate_id: maybe,
});

export const internDetailSchema = internRowSchema.extend({
  program_id: text,
  tasks: z.array(taskDetailSchema),
  checkins: z.array(checkinSchema),
  evaluations: evaluationsSchema,
  completion: completionSchema,
});

export type Person = z.infer<typeof person>;
export type UploadTicket = z.infer<typeof uploadTicketSchema>;
export type Criterion = z.infer<typeof criterion>;
export type Score = z.infer<typeof score>;
export type ProgramInput = z.infer<typeof programInput>;
export type Program = z.infer<typeof programSchema>;
export type PublicProgram = z.infer<typeof publicProgramSchema>;
export type MyApplication = z.infer<typeof myApplicationSchema>;
export type StaffApplication = z.infer<typeof staffApplicationSchema>;
export type BulkMoved = z.infer<typeof bulkMovedSchema>;
export type TemplateInput = z.infer<typeof templateInput>;
export type Template = z.infer<typeof templateSchema>;
export type AssignResult = z.infer<typeof assignResultSchema>;
export type Task = z.infer<typeof taskSchema>;
export type Submission = z.infer<typeof submission>;
export type TaskDetail = z.infer<typeof taskDetailSchema>;
export type ReviewItem = z.infer<typeof reviewItemSchema>;
export type Resource = z.infer<typeof resourceSchema>;
export type Checkin = z.infer<typeof checkinSchema>;
export type Evaluations = z.infer<typeof evaluationsSchema>;
export type Completion = z.infer<typeof completionSchema>;
export type Progress = z.infer<typeof progress>;
export type Placement = z.infer<typeof placementSchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
export type InternRow = z.infer<typeof internRowSchema>;
export type InternDetail = z.infer<typeof internDetailSchema>;

export interface ApplyInput {
  resume_key: string;
  links: string[];
  note?: string;
}

/** Exactly one of `application_ids`, `group` or `cohort`. */
export interface AssignInput {
  template_ids: string[];
  application_ids?: string[];
  group?: string;
  cohort?: boolean;
  start_on?: string;
}

export interface SubmissionInput {
  kind: SubmissionKind;
  url?: string;
  text?: string;
  file_key?: string;
  file_name?: string;
}

export interface UploadedFile {
  file_key: string;
  file_name: string;
}

export interface ReviewInput {
  decision: Decision;
  feedback?: string;
  scores?: Score[];
}

export interface ResourceInput {
  title: string;
  kind: ResourceKind;
  body?: string;
  url?: string | null;
  /** Omit when editing to keep the current file. */
  file_key?: string;
  file_name?: string;
  course_id?: string | null;
  week?: number;
  pinned?: boolean;
  visible_from_week?: number | null;
  published?: boolean;
  /** Neither `application_id` nor `group`: the whole cohort. */
  application_id?: string | null;
  group?: string;
}

export interface CheckinInput {
  done: string;
  next: string;
  blockers?: string;
}

export interface EvaluationInput {
  scores: Score[];
  comment?: string;
}

export interface ApplicationPatch {
  stage?: StaffStage;
  rating?: number | null;
  next_step?: string;
  next_step_at?: string | null;
  group?: string;
}

export interface DuplicateInput {
  title: string;
  starts_on: string;
  ends_on: string;
}
