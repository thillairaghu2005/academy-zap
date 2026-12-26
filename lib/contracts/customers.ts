/**
 * Admin customer contracts — mirror of
 * `backend/platform_core/contracts/customers.py`.
 */

import type { CertificateSummary, EnrollmentStatus } from "@/lib/contracts/content";
import type { SessionRole } from "@/lib/contracts/session";
import type { SupportTicket } from "@/lib/contracts/support";

/** The users list filters; also what a segment saves. Omitted means "any". */
export interface UserFilters {
  search?: string;
  role?: SessionRole;
  status?: "active" | "inactive";
  tag?: string;
  active_within_days?: number;
  /** Includes accounts that have never been active. */
  inactive_for_days?: number;
}

export type UserListQuery = UserFilters & { limit?: number; offset?: number };

export interface CustomerRow {
  id: string;
  email: string;
  display_name: string;
  role: SessionRole;
  is_active: boolean;
  created_at: string;
  last_active_at: string | null;
  tags: string[];
}

export interface CustomerPage {
  items: CustomerRow[];
  total: number;
}

export interface CustomerEnrollment {
  course_id: string;
  course_title: string;
  status: EnrollmentStatus;
  progress_pct: number;
  completed_lessons: number;
  total_lessons: number;
  enrolled_at: string;
  updated_at: string;
}

export interface CustomerEntitlement {
  product_id: string;
  kind: string;
  active: boolean;
  granted_at: string;
  expires_at: string | null;
}

export interface EntitlementGrant {
  product_id: string;
  kind: "course" | "plan";
  expires_at?: string | null;
}

export interface StaffNote {
  id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export interface CustomerRecord {
  /** `has_password: false` is when a set-password link can be offered. */
  user: CustomerRow & { has_password: boolean };
  enrollments: CustomerEnrollment[];
  entitlements: CustomerEntitlement[];
  certificates: CertificateSummary[];
  /** Internal notes included. */
  tickets: SupportTicket[];
  /** Newest first. */
  notes: StaffNote[];
}

export interface BulkResult {
  updated: number;
  skipped: { user_id: string; reason: string }[];
}

export interface Segment {
  id: string;
  name: string;
  filters: UserFilters;
  user_count: number;
  created_at: string;
}

export interface PasswordLink {
  /** `.../set-password#token=…`: the token is in the URL fragment. Shown once. */
  url: string;
  expires_at: string;
}

export interface ImportInput {
  /** Header row needs `email`; `name` and `tags` (`;`-separated) are optional. Max 500 rows. */
  csv: string;
  course_id?: string | null;
}

export interface ImportRow {
  line: number;
  email: string;
  status: "created" | "existing" | "error";
  detail: string | null;
  user_id: string | null;
  password_link: PasswordLink | null;
}

export interface ImportResult {
  rows: ImportRow[];
}
