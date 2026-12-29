import { z } from "zod";

export const apiUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  display_name: z.string().min(1),
  role: z.enum(["super_admin", "admin", "author", "intern", "student"]),
  is_active: z.boolean(),
  created_at: z.string(),
});

export const tokenPairSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.literal("bearer"),
});

export const authSessionSchema = z.object({
  user: apiUserSchema,
  tokens: tokenPairSchema,
});

const apiCourseFormatSchema = z.enum(["video", "interactive", "lab", "project", "judge"]);
const apiCareerTrackSchema = z.enum([
  "cyber_security",
  "web_development",
  "ai_ml",
  "cloud",
  "data_science",
  "game_dev",
  "interview_prep",
]);

const apiQuizSchema = z.object({
  shuffle: z.boolean(),
  questions: z.array(
    z.object({
      prompt: z.string(),
      multiple: z.boolean(),
      options: z.array(z.object({ text: z.string(), correct: z.boolean(), explanation: z.string() })),
    }),
  ),
});

const apiQuizViewSchema = z.object({
  pass_pct: z.number(),
  questions: z.array(
    z.object({
      id: z.number(),
      prompt: z.string(),
      multiple: z.boolean(),
      options: z.array(z.object({ id: z.number(), text: z.string() })),
    }),
  ),
});

const apiLessonSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  kind: z.enum(["video", "article", "quiz"]),
  duration_seconds: z.number(),
  position: z.number(),
  isPreview: z.boolean().optional(),
  is_preview: z.boolean().optional(),
  preview_body: z.string().nullable().optional(),
  has_video: z.boolean().optional(),
  has_captions: z.boolean().optional(),
  quiz: apiQuizSchema.nullable().optional(),
  transcript: z.string().nullable().optional(),
  chapters: z.string().nullable().optional(),
});

const apiSectionSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  position: z.number(),
  lessons: z.array(apiLessonSchema),
});

export const apiCourseSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  subtitle: z.string(),
  description: z.string(),
  category: z.string(),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  language: z.string(),
  status: z.enum(["draft", "in_review", "published"]),
  submitted_by: z.string().uuid().nullable().optional(),
  reviewed_by: z.string().uuid().nullable().optional(),
  instructor: z.object({ id: z.string().uuid(), display_name: z.string(), title: z.string() }),
  rating: z.number(),
  review_count: z.number(),
  price_cents: z.number(),
  enrolled_count: z.number(),
  estimated_hours: z.number(),
  syllabus: z.array(apiSectionSchema),
  created_at: z.string(),
  updated_at: z.string(),
  format: apiCourseFormatSchema.nullable().optional(),
  career_track: apiCareerTrackSchema.nullable().optional(),
  is_project_based: z.boolean().optional(),
  certificate_included: z.boolean().optional(),
});

export const apiCourseListSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().uuid(),
      title: z.string(),
      subtitle: z.string(),
      category: z.string(),
      level: z.enum(["beginner", "intermediate", "advanced"]),
      rating: z.number(),
      review_count: z.number(),
      price_cents: z.number(),
      enrolled_count: z.number(),
      estimated_hours: z.number(),
      total_lessons: z.number(),
      instructor_name: z.string(),
      language: z.string(),
      format: apiCourseFormatSchema,
      career_track: apiCareerTrackSchema,
      is_project_based: z.boolean(),
      certificate_included: z.boolean(),
    }),
  ),
  total: z.number(),
});

export const apiEnrollmentSchema = z.object({
  course_id: z.string().uuid(),
  user_id: z.string().uuid(),
  status: z.enum(["active", "completed"]),
  progress_pct: z.number(),
  last_lesson_id: z.string().uuid().nullable(),
  last_position_seconds: z.number(),
  enrolled_at: z.string(),
  updated_at: z.string(),
});

export const apiLessonContentSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  kind: z.enum(["video", "article", "quiz"]),
  duration_seconds: z.number(),
  position: z.number(),
  is_preview: z.boolean(),
  /** Article body — `null` for video lessons (playback is a signed manifest). */
  body: z.string().nullable(),
  transcript: z.string().nullable().optional(),
  chapters: z.string().nullable().optional(),
  quiz: apiQuizViewSchema.nullable().optional(),
});

export const apiCourseProgressSchema = z.object({
  enrollment: apiEnrollmentSchema.nullable(),
  completed_lesson_ids: z.array(z.string().uuid()),
});
export const apiMyLearningSchema = z.array(
  z.object({ enrollment: apiEnrollmentSchema, course: apiCourseListSchema.shape.items.element }),
);

const apiQuestionSchema = z.object({
  id: z.string().uuid(),
  type: z.enum(["mcq", "short_answer", "code"]),
  difficulty: z.enum(["easy", "medium", "hard"]),
  prompt: z.string(),
  options: z.array(z.string()).nullable().optional(),
  starter_code: z.string().nullable().optional(),
  domain: z.string().optional(),
});

export const apiAssessmentSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  category: z.string(),
  description: z.string(),
  version: z.number(),
  estimated_minutes: z.number(),
  attempts_allowed: z.number(),
  passing_percent: z.number(),
  questions: z.array(apiQuestionSchema),
});

export const apiAssessmentsSchema = z.array(apiAssessmentSchema);
export const apiAttemptSchema = z.object({
  attempt_id: z.string().uuid(),
  assessment_id: z.string().uuid(),
  user_id: z.string().uuid(),
  status: z.enum(["in_progress", "pending", "submitted", "expired", "abandoned"]),
  attempt_number: z.number(),
  started_at: z.string(),
  expires_at: z.string(),
  answers: z.array(
    z.object({
      question_id: z.string().uuid(),
      correct: z.boolean().nullable(),
      score: z.number(),
      submitted_at: z.string(),
    }),
  ),
  score: z.number(),
  integrity_flags: z.array(z.string()),
  submitted_at: z.string().nullable(),
  total_score: z.number(),
  passed: z.boolean(),
});
export const apiAttemptSummariesSchema = z.array(
  z.object({
    attempt_id: z.string().uuid(),
    attempt_number: z.number(),
    status: z.enum(["in_progress", "pending", "submitted", "expired", "abandoned"]),
    score: z.number(),
    passed: z.boolean(),
    correct_count: z.number(),
    question_count: z.number(),
    max_combo: z.number(),
    submitted_at: z.string().nullable(),
  }),
);
export const apiGradeResultSchema = z.object({
  attempt_id: z.string().uuid(),
  question_id: z.string().uuid(),
  correct: z.boolean().nullable(),
  score: z.number(),
  feedback: z.string(),
  combo: z.object({ count: z.number(), multiplier: z.number(), best: z.number() }),
});
export const apiAssessmentResultSchema = z.object({
  attempt_id: z.string().uuid(),
  assessment_id: z.string().uuid(),
  score: z.number(),
  total_score: z.number(),
  correct_count: z.number(),
  question_count: z.number(),
  time_taken_seconds: z.number(),
  max_combo: z.number(),
  integrity_flags: z.array(z.string()),
  passed: z.boolean(),
});

const apiRankStateSchema = z.object({
  user_id: z.string().uuid(),
  level: z.number(),
  rank_name: z.string(),
  prestige_tier: z.number(),
  completion_xp: z.number(),
  mastery_xp: z.number(),
  rank_progress_pct: z.number(),
  percentile_global: z.number(),
  percentile_cohort: z.number().nullable(),
  specialization_tag: z.string().nullable(),
});

const apiStreakStateSchema = z.object({
  user_id: z.string().uuid(),
  current_streak_days: z.number(),
  longest_streak_days: z.number(),
  freeze_tokens_available: z.number(),
  momentum_multiplier: z.number(),
  last_active_date: z.string(),
  status: z.enum(["active", "grace_period", "broken", "frozen"]),
});

const apiLeagueTierSchema = z.enum(["bronze", "silver", "gold", "platinum", "obsidian"]);

export const apiLeagueStandingSchema = z.object({
  user_id: z.string().uuid(),
  season_id: z.string().uuid(),
  league_tier: apiLeagueTierSchema,
  rank_in_league: z.number(),
  xp_this_season: z.number(),
  promotion_zone: z.boolean(),
  relegation_zone: z.boolean(),
});

/** Slice 09 — season read models. The active season is public metadata (GET
 * /seasons/current); the caller's standing is /me/league (null when unranked); the
 * tier board is /me/league/leaderboard. All values are server-derived from the
 * authoritative XP ledger — never client state. */
export const apiSeasonSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  status: z.enum(["scheduled", "active", "completed"]),
  start_at: z.string(),
  end_at: z.string(),
});

export const apiCurrentSeasonSchema = z.object({
  status: z.enum(["active", "scheduled", "none"]),
  season: apiSeasonSummarySchema.nullable(),
});

export const apiLeagueBoardEntrySchema = z.object({
  rank: z.number(),
  user_id: z.string().uuid(),
  display_name: z.string(),
  avatar_url: z.string().nullable(),
  xp_this_season: z.number(),
  is_me: z.boolean(),
});

export const apiLeagueBoardSchema = z.object({
  season_id: z.string().uuid(),
  tier: apiLeagueTierSchema,
  offset: z.number(),
  total: z.number(),
  entries: z.array(apiLeagueBoardEntrySchema),
  has_more: z.boolean(),
});

const apiGuildRollupSchema = z.object({
  guild_id: z.string().uuid(),
  member_count: z.number(),
  combined_xp_this_week: z.number(),
  guild_rank_global: z.number(),
});

/** §5.3 ProgressContext — the backend's authoritative progression state (GET /me/progress). */
export const apiProgressContextSchema = z.object({
  context_version: z.number(),
  user_id: z.string().uuid(),
  computed_at: z.string(),
  rank: apiRankStateSchema,
  streak: apiStreakStateSchema,
  league: apiLeagueStandingSchema.nullable(),
  guild: apiGuildRollupSchema.nullable(),
  unresolved_flags: z.array(z.string()),
  freeze_status: z.enum(["live", "frozen_pending_review"]),
});

/** §5.5 Leaderboard projection read (GET /leaderboards/{scope}) — one entry, ZRANGE-shaped. */
export const apiLeaderboardEntrySchema = z.object({
  rank: z.number(),
  user_id: z.string().uuid(),
  display_name: z.string(),
  avatar_url: z.string().nullable(),
  score: z.number(),
  level: z.number(),
  rank_name: z.string(),
  prestige_tier: z.number(),
  is_me: z.boolean(),
});

/** §5.5 Leaderboard page — bounded top-N slice with dense 1-based ranks. */
export const apiLeaderboardPageSchema = z.object({
  scope: z.string(),
  offset: z.number(),
  total: z.number(),
  entries: z.array(apiLeaderboardEntrySchema),
  has_more: z.boolean(),
});

/** §5.5 "My standing" read (GET /leaderboards/{scope}/me) — null when unranked. */
export const apiMyStandingSchema = apiLeaderboardEntrySchema.nullable();

/* ------------------------------------------------------------------ */
/*  Badges & credentials (§7.3, slice 08)                              */
/* ------------------------------------------------------------------ */

/** §7.3 Badge read (GET /me/badges) — the locked `Badge` contract. Status and verify
 * identity come from the server-owned signed credential, never from client state. */
export const apiBadgeSchema = z.object({
  badge_id: z.string(),
  name: z.string(),
  description: z.string(),
  credential_id: z.string(),
  verify_url: z.string(),
  earned_at: z.string(),
  status: z.enum(["verified", "flagged", "revoked"]),
  category: z.string(),
});

export const apiBadgesSchema = z.array(apiBadgeSchema);

/** §7.3 Public credential verification (GET /verify/{credential_id}) — read-only,
 * unauthenticated, server-side Ed25519 re-verification. Exposes only the fields the
 * verify page is allowed to show. */
export const apiCredentialVerifySchema = z.object({
  credential_id: z.string(),
  badge_name: z.string(),
  issuer: z.string(),
  subject: z.object({
    user_id: z.string(),
    display_name: z.string(),
  }),
  claim: z.object({
    category: z.string(),
    earned_at: z.string(),
    level: z.number(),
    rank_name: z.string(),
  }),
  signature: z.string(),
  status: z.enum(["verified", "flagged", "revoked"]),
  note: z.string(),
});

/* ------------------------------------------------------------------ */
/*  B3 — admin credential review queue (GET/POST /admin/reviews/*)    */
/* ------------------------------------------------------------------ */

const apiCredentialStatusSchema = z.enum(["verified", "flagged", "revoked"]);

export const apiCredentialStatusHistorySchema = z.object({
  id: z.string().uuid(),
  previous_status: apiCredentialStatusSchema,
  new_status: apiCredentialStatusSchema,
  reviewer_id: z.string().uuid(),
  reason: z.string().nullable(),
  created_at: z.string(),
});

export const apiCredentialReviewSchema = z.object({
  id: z.string().uuid(),
  public_id: z.string(),
  user_id: z.string().uuid(),
  badge_id: z.string(),
  credential_type: z.string(),
  status: apiCredentialStatusSchema,
  issuer: z.string(),
  source_event_id: z.string().uuid(),
  issued_at: z.string(),
});

export const apiCredentialReviewDetailSchema = apiCredentialReviewSchema.extend({
  history: z.array(apiCredentialStatusHistorySchema),
});

export const apiCredentialReviewListSchema = z.array(apiCredentialReviewSchema);

export const apiCredentialTransitionResultSchema = z.object({
  id: z.string().uuid(),
  status: apiCredentialStatusSchema,
  history: z.array(apiCredentialStatusHistorySchema),
});

/* ------------------------------------------------------------------ */
/*  B6 — lab engine + notebook (catalog, progress, execution, complete) */
/* ------------------------------------------------------------------ */

export const apiLabObjectiveSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  hints: z.array(z.string()),
  requires_terminal: z.boolean(),
});

export const apiLabSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  category: z.string(),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  description: z.string(),
  estimated_minutes: z.number(),
  success_rate_pct: z.number(),
  requires_gui: z.boolean(),
  hard_timeout_minutes: z.number(),
  objectives: z.array(apiLabObjectiveSchema),
});

export const apiLabCellSchema = z.object({
  id: z.string().uuid(),
  cell_type: z.enum(["markdown", "code"]),
  content: z.string(),
  position: z.number(),
});

export const apiLabSectionSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  position: z.number(),
  cells: z.array(apiLabCellSchema),
});

export const apiLabVersionSchema = z.object({
  version: z.number(),
  sections: z.array(apiLabSectionSchema),
});

export const apiLabDetailSchema = apiLabSchema.extend({
  notebook: apiLabVersionSchema.nullable(),
});

export const apiCellExecutionStateSchema = z.object({
  execution_id: z.string().uuid().nullable(),
  status: z.enum(["not_run", "queued", "processing", "succeeded", "failed", "error"]),
  stdout: z.string().nullable(),
  stderr: z.string().nullable(),
  exit_code: z.number().nullable(),
  runtime_ms: z.number().nullable(),
  memory_kb: z.number().nullable(),
  error: z.string().nullable(),
  executed_at: z.string().nullable(),
  updated_at: z.string().nullable(),
});

export const apiLabProgressSchema = z.object({
  progress_id: z.string().uuid(),
  lab_id: z.string().uuid(),
  version: z.number(),
  user_id: z.string().uuid(),
  status: z.enum(["in_progress", "completed"]),
  code: z.record(z.string(), z.string()),
  outputs: z.record(z.string(), apiCellExecutionStateSchema),
  hints_used: z.number(),
  started_at: z.string(),
  updated_at: z.string(),
  completed_at: z.string().nullable(),
});

export const apiCellExecutionAcceptedSchema = z.object({
  execution_id: z.string().uuid(),
  cell_id: z.string().uuid(),
  status: z.literal("queued"),
  received_at: z.string(),
});

export const apiLabProgressSaveResultSchema = z.object({
  progress_id: z.string().uuid(),
  updated_at: z.string(),
});

export const apiCheckpointResultSchema = z.object({
  checkpoint_id: z.string().uuid(),
  created_at: z.string(),
});

export const apiLabCompleteResultSchema = z.object({
  lab_id: z.string().uuid(),
  session_id: z.string().uuid(),
  objectives_completed: z.array(z.string()),
  time_taken_seconds: z.number(),
  hints_used: z.number(),
});

export type ApiUser = z.infer<typeof apiUserSchema>;
export type AuthSession = z.infer<typeof authSessionSchema>;

export const apiUploadTicketSchema = z.object({
  url: z.string(),
  fields: z.record(z.string(), z.string()),
  key: z.string(),
});

export const apiLessonMediaSchema = z.object({
  has_video: z.boolean(),
  has_captions: z.boolean(),
  duration_seconds: z.number(),
});

export const apiSignedManifestSchema = z.object({
  lesson_id: z.string().uuid(),
  user_id: z.string().uuid(),
  manifest_url: z.string(),
  expires_at: z.string(),
  signature: z.string(),
  captions_url: z.string().nullable(),
});

export const apiCertificatesSchema = z.array(
  z.object({
    credential_id: z.string(),
    course_id: z.string().uuid().nullable(),
    course_title: z.string(),
    issued_at: z.string(),
    status: z.string(),
  }),
);

/* Support and customers (phase 5). */

const apiRoleSchema = apiUserSchema.shape.role;

export const apiTicketSchema = z.object({
  id: z.string(),
  subject: z.string(),
  category: z.enum(["billing", "courses", "judge", "labs", "assessments", "account", "other"]),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  status: z.enum(["open", "pending", "resolved", "closed"]),
  created_by: z.string(),
  created_by_name: z.string(),
  assignee_id: z.string().nullable(),
  assignee_name: z.string().nullable(),
  messages: z.array(
    z.object({
      id: z.string(),
      author_id: z.string(),
      author_name: z.string(),
      author_role: z.enum(["learner", "agent"]),
      body: z.string(),
      internal_note: z.boolean(),
      created_at: z.string(),
    }),
  ),
  created_at: z.string(),
  updated_at: z.string(),
});

export const apiSupportAgentsSchema = z.array(
  z.object({ id: z.string(), display_name: z.string() }),
);

const apiCustomerRowSchema = apiUserSchema.extend({
  last_active_at: z.string().nullable(),
  tags: z.array(z.string()),
});

export const apiCustomerPageSchema = z.object({
  items: z.array(apiCustomerRowSchema),
  total: z.number(),
});

export const apiStaffNoteSchema = z.object({
  id: z.string(),
  author_name: z.string(),
  body: z.string(),
  created_at: z.string(),
});

export const apiCustomerRecordSchema = z.object({
  user: apiCustomerRowSchema.extend({ has_password: z.boolean() }),
  enrollments: z.array(
    z.object({
      course_id: z.string(),
      course_title: z.string(),
      status: z.enum(["active", "completed"]),
      progress_pct: z.number(),
      completed_lessons: z.number(),
      total_lessons: z.number(),
      enrolled_at: z.string(),
      updated_at: z.string(),
    }),
  ),
  entitlements: z.array(
    z.object({
      product_id: z.string(),
      kind: z.string(),
      active: z.boolean(),
      granted_at: z.string(),
      expires_at: z.string().nullable(),
    }),
  ),
  certificates: z.array(
    z.object({
      credential_id: z.string(),
      course_id: z.string().nullable(),
      course_title: z.string(),
      issued_at: z.string(),
      status: z.string(),
    }),
  ),
  tickets: z.array(apiTicketSchema),
  notes: z.array(apiStaffNoteSchema),
});

export const apiBulkResultSchema = z.object({
  updated: z.number(),
  skipped: z.array(z.object({ user_id: z.string(), reason: z.string() })),
});

export const apiAdminProblemSchema = z.object({
  id: z.string(),
  slug: z.string(),
  published: z.boolean(),
  title: z.string(),
  difficulty: z.enum(["easy", "medium", "hard"]),
  estimated_minutes: z.number(),
  topics: z.array(z.string()),
  is_free: z.boolean(),
  statement: z.string(),
  constraints: z.array(z.string()),
  starter_code: z.string(),
  time_limit_ms: z.number(),
  memory_limit_kb: z.number(),
  sample_cases: z.array(
    z.object({
      input: z.string(),
      output: z.string(),
      explanation: z.string().nullish().transform((value) => value ?? undefined),
    }),
  ),
  hidden_cases: z.array(z.object({ input: z.string(), expected_output: z.string() })),
});

export const apiSegmentSchema = z.object({
  id: z.string(),
  name: z.string(),
  // The backend sends every filter, unset ones as null or "".
  filters: z
    .object({
      search: z.string(),
      role: apiRoleSchema.nullable(),
      status: z.enum(["active", "inactive"]).nullable(),
      tag: z.string().nullable(),
      active_within_days: z.number().nullable(),
      inactive_for_days: z.number().nullable(),
    })
    .transform((filters) => ({
      search: filters.search || undefined,
      role: filters.role ?? undefined,
      status: filters.status ?? undefined,
      tag: filters.tag ?? undefined,
      active_within_days: filters.active_within_days ?? undefined,
      inactive_for_days: filters.inactive_for_days ?? undefined,
    })),
  user_count: z.number(),
  created_at: z.string(),
});

export const apiPasswordLinkSchema = z.object({ url: z.string(), expires_at: z.string() });

export const apiImportResultSchema = z.object({
  rows: z.array(
    z.object({
      line: z.number(),
      email: z.string(),
      status: z.enum(["created", "existing", "error"]),
      detail: z.string().nullable(),
      user_id: z.string().nullable(),
      password_link: apiPasswordLinkSchema.nullable(),
    }),
  ),
});
