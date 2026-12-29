import { z } from "zod";

import {
  apiRequest,
  listCustomersFromApi,
  listStudioCoursesFromApi,
  listStudioProblemsFromApi,
  listTicketsFromApi,
  getCredentialReviewFromApi,
  listCredentialReviewsFromApi,
  transitionCredentialFromApi,
} from "@/lib/api/client";
import type {
  BadgeStatus,
  CredentialReview,
  CredentialReviewDetail,
  CredentialTransitionResult,
} from "@/lib/contracts/gamification";
import { AUTH_MODE } from "@/lib/config";
import { listLabs } from "@/lib/data/lab";
import type { AuditEntry } from "@/lib/fixtures/seed/admin";
import { REAL_BACKEND } from "@/lib/features";
import {
  getCredentialReview as getDemoCredentialReview,
  listCredentialReviews as listDemoCredentialReviews,
  transitionCredentialReview as transitionDemoCredentialReview,
  getAdminDashboard as getDemoAdminDashboard,
  listAuditEntries as listDemoAuditEntries,
  type AdminDashboardData,
} from "./engines/admin";
export { listAdminOrders, listAdminUsers, setUserRole } from "./engines/admin";
export type { AdminDashboardData } from "./engines/admin";

const auditSchema = z.array(
  z.object({
    id: z.string(),
    actor_user_id: z.string(),
    action: z.string(),
    resource_type: z.string(),
    resource_id: z.string(),
    context: z.record(z.string(), z.unknown()),
    created_at: z.string(),
  }),
);

export async function listAuditEntries(): Promise<AuditEntry[]> {
  if (!REAL_BACKEND) return listDemoAuditEntries();
  return (await apiRequest("/admin/audit", auditSchema)).map((row) => ({
    id: row.id,
    actor_id: row.actor_user_id,
    // The log stores ids only.
    actor_name: row.actor_user_id.slice(0, 8),
    action: row.action,
    entity: row.resource_type,
    entity_id: row.resource_id,
    detail: Object.entries(row.context)
      .map(([key, value]) => `${key}: ${typeof value === "object" ? JSON.stringify(value) : value}`)
      .join(", "),
    created_at: row.created_at,
  }));
}

export async function getAdminDashboard(actorId: string): Promise<AdminDashboardData> {
  if (!REAL_BACKEND) return getDemoAdminDashboard(actorId);
  const [courses, labs, problems, users, tickets, audit] = await Promise.all([
    listStudioCoursesFromApi(),
    listLabs(),
    listStudioProblemsFromApi(),
    listCustomersFromApi({ limit: 1 }),
    listTicketsFromApi(true),
    listAuditEntries(),
  ]);
  return {
    counts: {
      courses: courses.length,
      labs: labs.length,
      problems: problems.length,
      orders: 0, // no commerce yet; the card is hidden
      users: users.total,
      tickets: tickets.length,
    },
    recent_audit: audit.slice(0, 5),
  };
}

/**
 * B3 — admin credential review queue data boundary.
 *
 * `AUTH_MODE=demo` → isolated demo fixtures (same contract, same transition rules).
 * `AUTH_MODE=backend` → the real RBAC-gated FastAPI review queue; the admin identity and
 * org scope come from the token, never from the client.
 */
export async function listCredentialReviews(status: BadgeStatus): Promise<CredentialReview[]> {
  if (AUTH_MODE === "backend") return listCredentialReviewsFromApi(status);
  return listDemoCredentialReviews(status);
}

export async function getCredentialReview(credentialId: string): Promise<CredentialReviewDetail> {
  if (AUTH_MODE === "backend") return getCredentialReviewFromApi(credentialId);
  return getDemoCredentialReview(credentialId);
}

export async function transitionCredentialReview(
  credentialId: string,
  toStatus: "verified" | "revoked",
  reason: string | null,
): Promise<CredentialTransitionResult> {
  if (AUTH_MODE === "backend") {
    return transitionCredentialFromApi(credentialId, toStatus, reason);
  }
  return transitionDemoCredentialReview(credentialId, toStatus, reason);
}
