/**
 * Local demo Admin/CMS service (build.md F7).
 *
 * The real CMS exposes role-gated admin endpoints; the mock mirrors those
 * shapes against the fixture stores. Every write goes through an
 * append-only audit log (`logAudit`) — the moderation/audit view renders it
 * and nothing rewrites history.
 *
 * Orders / Users / Labs / Problems are manage-style read lists here. Course
 * authoring lives in `services/studio.ts`.
 *
 * Mock rules (deterministic, demoable):
 *  - acting user id "boom"   → 503 (dashboard error state)
 */

import {
  isAdminRole,
  type SessionUser,
} from "@/lib/contracts/session";
import type {
  Order,
} from "@/lib/contracts/commerce";
import {
  MOCK_COURSES,
} from "@/lib/fixtures/seed/courses";
import {
  listLabs,
} from "@/lib/fixtures/services/engines/lab";
import {
  listProblems,
} from "@/lib/fixtures/services/engines/judge";
import {
  applyDemoReviewTransition,
  auditEntries,
  ledgerEntryIdForAuditSeed,
  logAudit,
  MOCK_ADMIN_USERS,
  MOCK_CREDENTIAL_REVIEW_DETAILS,
  MOCK_CREDENTIAL_REVIEWS,
  type AuditEntry,
} from "@/lib/fixtures/seed/admin";
import type {
  BadgeStatus,
  CredentialReview,
  CredentialReviewDetail,
  CredentialTransitionResult,
} from "@/lib/contracts/gamification";
import {
  MOCK_DEMO_USER_ID,
  mockOrders,
  seedDemoOrders,
} from "@/lib/fixtures/seed/commerce";
import {
  mockTickets,
} from "@/lib/fixtures/seed/support";
import {
  MOCK_ADMIN,
} from "@/lib/fixtures/seed/users";
import {
  MockDataError,
} from "@/lib/fixtures/services/errors";
import {
  delay,
  jitter,
} from "@/lib/fixtures/services/helpers";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface AdminDashboardData {
  counts: {
    courses: number;
    labs: number;
    problems: number;
    orders: number;
    users: number;
    tickets: number;
  };
  recent_audit: AuditEntry[];
}

/* ------------------------------------------------------------------ */
/*  Dashboard                                                          */
/* ------------------------------------------------------------------ */

export async function getAdminDashboard(
  actorId: string,
): Promise<AdminDashboardData> {
  await delay(jitter(240));
  if (actorId === "boom") {
    throw new MockDataError(
      "admin_down",
      "Admin demo data is unavailable (simulated).",
      503,
    );
  }
  seedDemoOrders();
  return {
    counts: {
      courses: MOCK_COURSES.length,
      labs: (await listLabs()).length,
      problems: (await listProblems()).length,
      orders: mockOrders.size,
      users: MOCK_ADMIN_USERS.length,
      tickets: mockTickets.size,
    },
    recent_audit: auditEntries.slice(0, 5),
  };
}

/* ------------------------------------------------------------------ */
/*  Orders / Users / Labs / Problems — manage-style reads               */
/* ------------------------------------------------------------------ */

export async function listAdminOrders(): Promise<Order[]> {
  await delay(jitter(240));
  seedDemoOrders();
  return [...mockOrders.values()].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );
}

export async function listAdminUsers(): Promise<SessionUser[]> {
  await delay(jitter(200));
  return MOCK_ADMIN_USERS;
}

export async function setUserRole(
  userId: string,
  role: SessionUser["role"],
  actor: SessionUser,
): Promise<SessionUser> {
  await delay(jitter(260));
  const actorIsAdmin = isAdminRole(actor.role);
  if (!actorIsAdmin) {
    throw new MockDataError("forbidden", "Only administrators can modify user roles.", 403);
  }
  const user = MOCK_ADMIN_USERS.find((u) => u.id === userId);
  if (!user) throw new MockDataError("user_not_found", "User was not found.", 404);
  if (user.id === MOCK_DEMO_USER_ID && (role === "admin" || role === "super_admin")) {
    // The demo learner stays a learner so the public demo never silently
    // unlocks /admin. Explicit 409 (was a silent no-op that actually
    // applied the role — audit A4 fix).
    throw new MockDataError(
      "role_locked",
      "The demo learner account cannot be granted admin.",
      409,
    );
  }
  user.role = role;
  logAudit({
    actor_id: actor.id,
    actor_name: actor.display_name,
    action: "user.role_changed",
    entity: "user",
    entity_id: userId,
    detail: `Set role to ${role} for ${user.display_name}.`,
  });
  return user;
}

export async function listAuditEntries(): Promise<AuditEntry[]> {
  await delay(jitter(220));
  // Resolve the seeded ledger links against the real chained ledger so log
  // rows that changed XP balances carry a live ledger_entry_id (Task 3).
  const enriched: AuditEntry[] = [];
  for (const entry of auditEntries) {
    const ledgerEntryId = await ledgerEntryIdForAuditSeed(entry);
    enriched.push(
      ledgerEntryId ? { ...entry, ledger_entry_id: ledgerEntryId } : entry,
    );
  }
  return enriched;
}

/** B3 — the admin credential review queue (flagged first, oldest first). */
export async function listCredentialReviews(
  status: BadgeStatus = "flagged",
): Promise<CredentialReview[]> {
  await delay(jitter(220));
  return MOCK_CREDENTIAL_REVIEWS.filter((review) => review.status === status);
}

/** B3 — one review with its full immutable history. */
export async function getCredentialReview(
  credentialId: string,
): Promise<CredentialReviewDetail> {
  await delay(jitter(200));
  const detail = MOCK_CREDENTIAL_REVIEW_DETAILS[credentialId];
  if (!detail) {
    throw new MockDataError("review_not_found", "No review with this id exists.", 404);
  }
  return detail;
}

/** B3 — server-owned decision: clear (verified) or revoke; history is appended, never
 * rewritten. Invalid transitions (e.g. revoke -> verified) fail like the real API. */
export async function transitionCredentialReview(
  credentialId: string,
  toStatus: "verified" | "revoked",
  reason: string | null,
): Promise<CredentialTransitionResult> {
  await delay(jitter(260));
  const existing = MOCK_CREDENTIAL_REVIEW_DETAILS[credentialId];
  if (!existing) {
    throw new MockDataError("review_not_found", "No review with this id exists.", 404);
  }
  const allowed =
    existing.status === "flagged"
      ? new Set(["verified", "revoked"])
      : existing.status === "verified"
        ? new Set(["revoked"])
        : new Set<string>();
  if (!allowed.has(toStatus)) {
    throw new MockDataError(
      "invalid_transition",
      `Cannot transition a ${existing.status} credential to ${toStatus}.`,
      409,
    );
  }
  logAudit({
    actor_id: MOCK_ADMIN.id,
    actor_name: MOCK_ADMIN.display_name,
    action: toStatus === "verified" ? "credential.cleared" : "credential.revoked",
    entity: "credential",
    entity_id: existing.public_id,
    detail: `${toStatus === "verified" ? "Cleared" : "Revoked"} credential ${existing.public_id}.`,
  });
  const updated = applyDemoReviewTransition(credentialId, toStatus, reason);
  return {
    id: updated.id,
    status: updated.status,
    history: updated.history,
  };
}
