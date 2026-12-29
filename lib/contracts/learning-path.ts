/**
 * Domain contracts for Learning Categories, Structured Learning Paths,
 * Announcements, and Course Completion Certificates.
 */

export interface TechnologyCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
  active: boolean;
}

export type PathDifficulty = "Foundational" | "Associate" | "Professional";

export type PathMilestoneKind = "course" | "lab" | "assessment" | "challenge";

export interface PathMilestone {
  id: string;
  title: string;
  description: string;
  kind: PathMilestoneKind;
  /** ID of the linked course, lab, assessment, or judge problem */
  targetId: string;
  durationLabel: string;
  xpReward: number;
  url: string;
}

export interface PathStage {
  stageNumber: number;
  title: string;
  subtitle: string;
  milestones: PathMilestone[];
}

export interface LearningPath {
  id: string;
  slug: string;
  role: string;
  title: string;
  summary: string;
  description: string;
  category: string;
  difficulty: PathDifficulty;
  targetAudience: string[];
  prerequisites: string[];
  skills: string[];
  stages: PathStage[];
  completionRequirements: string[];
  capstoneProject: {
    title: string;
    description: string;
    deliverable: string;
  };
  estimatedHours: number;
  ceus: number;
  xpReward: number;
  credentialTitle: string;
  status: "published" | "draft";
}

export interface PathProgressSnapshot {
  enrolled: boolean;
  completedMilestoneIds: Set<string>;
  inProgressMilestoneIds: Set<string>;
  completedCount: number;
  totalCount: number;
  progressPct: number;
  status: "not-started" | "in-progress" | "completed";
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  body: string;
  audience: "all" | "learners" | "instructors";
  publishedAt: string;
  authorName: string;
  active: boolean;
}

export interface EarnedCertificate {
  credentialId: string;
  userId: string;
  learnerName: string;
  courseId: string;
  courseTitle: string;
  category: string;
  completedAt: string;
  ceus: number;
  verificationUrl: string;
}

/* ------------------------------------------------------------------ */
/*  Paths served by the backend: an ordered list of courses            */
/*  Mirrors `platform_core/contracts/paths.py`                         */
/* ------------------------------------------------------------------ */

export interface PathCourse {
  id: string;
  title: string;
  level: string;
  estimated_hours: number;
  published: boolean;
}

/** Counts and hours cover published courses only. */
export interface PathSummary {
  id: string;
  title: string;
  role: string;
  summary: string;
  category: string;
  difficulty: PathDifficulty;
  skills: string[];
  course_count: number;
  total_hours: number;
}

export interface CoursePath extends PathSummary {
  description: string;
  credential_title: string;
  status: "draft" | "published";
  /** In path order. */
  courses: PathCourse[];
  started: boolean;
}

export interface PathInput {
  title: string;
  role: string;
  summary: string;
  description: string;
  category: string;
  difficulty: PathDifficulty;
  credential_title: string;
  skills: string[];
  course_ids: string[];
}
