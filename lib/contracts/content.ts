/**
 * Content Engine contracts (platform doc §4.1, §4.4).
 *
 * The source doc locks the ContentProvider Protocol method shapes
 * (get_course, get_playback_manifest) but NOT the full Course /
 * SignedManifest / Enrollment field lists — those come from the `courses`,
 * `lessons`, `enrollments` table references. Field choices here are
 * reasonable decisions, logged in the assumption register (index.ts).
 */

export type CourseLevel = "beginner" | "intermediate" | "advanced";
export type LessonKind = "video" | "article" | "quiz";
export type CourseFormat = "video" | "interactive" | "lab" | "project" | "judge";
export type CareerTrack = "cyber_security" | "web_development" | "ai_ml" | "cloud" | "data_science" | "game_dev" | "interview_prep";
export type DurationFilter = "under_2" | "2_to_5" | "5_to_10" | "over_10";
export type CourseSort = "popular" | "rated" | "newest" | "recommended" | "shortest";
/**
 * §4.4 — draft vs published. `in_review` is a leftover database value: courses
 * are published directly and nothing sets it.
 */
export type ContentStatus = "draft" | "in_review" | "published";
export type EnrollmentStatus = "active" | "completed";

export interface CourseInstructor {
  id: string;
  display_name: string;
  title: string;
}

export interface CourseLesson {
  id: string;
  title: string;
  kind: LessonKind;
  /** Seconds of video; 0 for articles */
  duration_seconds: number;
  position: number;
  /** Guest-accessible lesson preview, served by the Content Engine. */
  isPreview: boolean;
  /** Article text. Public course detail sends it for preview lessons only; studio sends all. */
  preview_body?: string | null;
  has_video?: boolean;
  has_captions?: boolean;
  /** Studio only, answers included. Learners get `LessonDetail`. */
  quiz?: Quiz | null;
  transcript?: string | null;
  chapters?: string | null;
}

export interface QuizOption {
  text: string;
  correct: boolean;
  explanation: string;
}

export interface QuizQuestion {
  prompt: string;
  multiple: boolean;
  options: QuizOption[];
}

export interface Quiz {
  shuffle: boolean;
  questions: QuizQuestion[];
}

/** A quiz before submission: no answers. Ids are the authored positions. */
export interface QuizView {
  pass_pct: number;
  questions: {
    id: number;
    prompt: string;
    multiple: boolean;
    options: { id: number; text: string }[];
  }[];
}

export interface QuizResult {
  passed: boolean;
  score_pct: number;
  questions: {
    id: number;
    correct: boolean;
    /** Every option after a pass; only the chosen ones after a fail. */
    options: { id: number; correct: boolean; explanation: string }[];
  }[];
}

/** What GET /lessons/{id} returns to someone who may open the lesson. */
export interface LessonDetail {
  body: string | null;
  transcript?: string | null;
  chapters?: string | null;
  quiz?: QuizView | null;
}

export interface LessonPreview {
  lesson_id: string;
  title: string;
  kind: LessonKind;
  duration_seconds: number;
  body: string;
  manifest_url: string | null;
}

export interface Review {
  id: string;
  author_name: string;
  rating: number;
  comment: string;
  date: string;
  hidden: boolean;
}

export interface ReviewPage {
  rating: number;
  review_count: number;
  /** Rows the caller can list; staff also see hidden ones. */
  total: number;
  offset: number;
  reviews: Review[];
  mine: Review | null;
  can_review: boolean;
}

export interface CourseSection {
  id: string;
  title: string;
  position: number;
  lessons: CourseLesson[];
}

export interface Course {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: CourseLevel;
  language: string;
  /** §4.4 draft vs published */
  status: ContentStatus;
  /** Unused review columns, still sent by the API. */
  submitted_by?: string | null;
  reviewed_by?: string | null;
  instructor: CourseInstructor;
  rating: number;
  review_count: number;
  /** 0 = free */
  price_cents: number;
  enrolled_count: number;
  estimated_hours: number;
  syllabus: CourseSection[];
  created_at: string;
  updated_at: string;
  format?: CourseFormat;
  career_track?: CareerTrack;
  is_project_based?: boolean;
  certificate_included?: boolean;
}

/** Lightweight card shape for catalog hits */
export interface CourseSummary {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  level: CourseLevel;
  rating: number;
  review_count: number;
  price_cents: number;
  enrolled_count: number;
  estimated_hours: number;
  total_lessons: number;
  instructor_name: string;
  language: string;
  /** Seed for the gradient cover art (mock stand-in for poster art) */
  cover_hue: number;
  format: CourseFormat;
  career_track: CareerTrack;
  is_project_based: boolean;
  certificate_included: boolean;
}

/**
 * SignedManifest — signed, short-TTL HLS URL (platform §2.3/§4.1).
 * In mock mode `signature` is a deterministic stand-in; a future integration
 * signs with a server-held key and enforces expiry (a fetch after
 * `expires_at` must 403).
 */
export interface SignedManifest {
  lesson_id: string;
  user_id: string;
  manifest_url: string;
  expires_at: string;
  signature: string;
  /** WebVTT captions URL, null when the lesson has none */
  captions_url: string | null;
}

export interface Enrollment {
  course_id: string;
  user_id: string;
  status: EnrollmentStatus;
  /** 0-100 across all lessons */
  progress_pct: number;
  /** Resume position */
  last_lesson_id: string | null;
  last_position_seconds: number;
  enrolled_at: string;
  updated_at: string;
}

export interface CourseProgress {
  enrollment: Enrollment | null;
  completed_lesson_ids: string[];
}

/* ------------------------------------------------------------------ */
/*  Catalog search — mock Meilisearch response shape                    */
/*  (mirrors the real Meilisearch JSON API field names so the later     */
/*  swap to the self-hosted Meilisearch instance is field-identical)    */
/* ------------------------------------------------------------------ */

export interface CatalogFacet {
  category: string;
  count: number;
}

export interface MeilisearchCatalogResponse {
  hits: CourseSummary[];
  query: string;
  processingTimeMs: number;
  limit: number;
  offset: number;
  estimatedTotalHits: number;
}

export interface CatalogQuery {
  query?: string;
  category?: string;
  price?: "free" | "paid" | "all";
  level?: CourseLevel | "all";
  page?: number;
  pageSize?: number;
  duration?: DurationFilter;
  format?: CourseFormat | "all";
  careerTrack?: CareerTrack | "all";
  projectBased?: boolean;
  certificateIncluded?: boolean;
  minRating?: number;
  sort?: CourseSort;
}

/* ------------------------------------------------------------------ */
/*  Studio (authoring) and certificates                                 */
/* ------------------------------------------------------------------ */

export interface CourseInput {
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: CourseLevel;
  language: string;
  price_cents: number;
  estimated_hours: number;
  format?: CourseFormat | null;
  career_track?: CareerTrack | null;
  is_project_based?: boolean;
  certificate_included?: boolean;
}

/** `id` omitted means new. Positions come from list order. */
export interface LessonInput {
  id?: string;
  title: string;
  kind: LessonKind;
  is_preview: boolean;
  body: string | null;
  quiz?: Quiz | null;
  transcript?: string | null;
  chapters?: string | null;
}

export interface SectionInput {
  id?: string;
  title: string;
  lessons: LessonInput[];
}

export type UploadKind = "video" | "captions";

export interface LessonMedia {
  has_video: boolean;
  has_captions: boolean;
  duration_seconds: number;
}

export interface CertificateSummary {
  credential_id: string;
  /** null for an internship certificate. */
  course_id: string | null;
  course_title: string;
  issued_at: string;
  status: string;
}

/** What the studio offers and the backend-mode catalog filters by. */
export const COURSE_CATEGORIES = ["Cybersecurity", "Web Development", "Cloud & DevOps", "Programming"];
