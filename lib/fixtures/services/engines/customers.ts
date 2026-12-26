/**
 * Demo customer service: same shapes and access rules as the admin routes. State lives in memory
 * and resets on reload.
 */
import type {
  BulkResult,
  CustomerPage,
  CustomerRecord,
  CustomerRow,
  EntitlementGrant,
  ImportInput,
  ImportResult,
  ImportRow,
  PasswordLink,
  Segment,
  StaffNote,
  UserFilters,
  UserListQuery,
} from "@/lib/contracts/customers";
import { isAdminRole, type SessionUser } from "@/lib/contracts/session";
import { logAudit, MOCK_ADMIN_USERS } from "@/lib/fixtures/seed/admin";
import { MOCK_COURSES_BY_ID } from "@/lib/fixtures/seed/courses";
import { mockCompletedLessons } from "@/lib/fixtures/seed/store";
import { mockTickets } from "@/lib/fixtures/seed/support";
import { enroll, listCertificates, listMyLearning } from "@/lib/fixtures/services/content";
import { MockDataError } from "@/lib/fixtures/services/errors";
import { delay, jitter } from "@/lib/fixtures/services/helpers";

const DAY = 24 * 60 * 60 * 1000;

export const demoInactive = new Set<string>();
const tags = new Map<string, Set<string>>();
const notes = new Map<string, StaffNote[]>();
const entitlements = new Map<string, CustomerRecord["entitlements"]>();
/** Imported accounts that have no password yet. */
const noPassword = new Set<string>();
const passwordTokens = new Map<string, string>();
const spentTokens = new Set<string>();
const imported = new Map<string, string>();
const segments: Omit<Segment, "user_count">[] = [];
let counter = 1;

const nextId = (prefix: string) => `${prefix}-${Date.now()}-${counter++}`;

async function guard(actor: SessionUser): Promise<void> {
  await delay(jitter(200));
  if (!isAdminRole(actor.role)) {
    throw new MockDataError("forbidden", "You do not have permission to perform this action.", 403);
  }
}

function canManage(actor: SessionUser, user: SessionUser): boolean {
  return actor.role === "super_admin" || !isAdminRole(user.role);
}

function byId(userId: string): SessionUser {
  const user = MOCK_ADMIN_USERS.find((u) => u.id === userId);
  if (!user) throw new MockDataError("user_not_found", "User not found.", 404);
  return user;
}

function manageable(actor: SessionUser, userId: string): SessionUser {
  const user = byId(userId);
  if (!canManage(actor, user)) {
    throw new MockDataError("forbidden", "Only a super admin can manage admin accounts.", 403);
  }
  return user;
}

function audit(actor: SessionUser, action: string, entityId: string, detail: string): void {
  logAudit({
    actor_id: actor.id,
    actor_name: actor.display_name,
    action,
    entity: "user",
    entity_id: entityId,
    detail,
  });
}

function row(user: SessionUser): CustomerRow {
  const index = MOCK_ADMIN_USERS.indexOf(user);
  const created = imported.get(user.id);
  return {
    id: user.id,
    email: user.email,
    display_name: user.display_name,
    role: user.role,
    is_active: !demoInactive.has(user.id),
    created_at: created ?? new Date(Date.UTC(2026, 0, 1 + index * 7)).toISOString(),
    // Seeded accounts were last seen 0, 3, 6… days ago; imported ones never.
    last_active_at: created ? null : new Date(Date.now() - index * 3 * DAY).toISOString(),
    tags: [...(tags.get(user.id) ?? [])].sort(),
  };
}

function matching(filters: UserFilters): CustomerRow[] {
  const needle = filters.search?.toLowerCase() ?? "";
  const tag = filters.tag?.trim().toLowerCase();
  const since = (days: number) => new Date(Date.now() - days * DAY).toISOString();
  return MOCK_ADMIN_USERS.map(row).filter(
    (u) =>
      `${u.display_name} ${u.email}`.toLowerCase().includes(needle) &&
      (!filters.role || u.role === filters.role) &&
      (!filters.status || u.is_active === (filters.status === "active")) &&
      (!tag || u.tags.includes(tag)) &&
      (!filters.active_within_days ||
        (u.last_active_at !== null && u.last_active_at >= since(filters.active_within_days))) &&
      (!filters.inactive_for_days ||
        u.last_active_at === null ||
        u.last_active_at < since(filters.inactive_for_days)),
  );
}

export async function listCustomers(
  query: UserListQuery,
  actor: SessionUser,
): Promise<CustomerPage> {
  await guard(actor);
  const matches = matching(query);
  const offset = query.offset ?? 0;
  return { items: matches.slice(offset, offset + (query.limit ?? 20)), total: matches.length };
}

export async function getCustomer(userId: string, actor: SessionUser): Promise<CustomerRecord> {
  await guard(actor);
  const user = byId(userId);
  const learning = await listMyLearning(userId);
  return structuredClone({
    user: { ...row(user), has_password: !noPassword.has(userId) },
    enrollments: learning.map(({ enrollment, course }) => ({
      course_id: course.id,
      course_title: course.title,
      status: enrollment.status,
      progress_pct: enrollment.progress_pct,
      completed_lessons: mockCompletedLessons.get(`${userId}:${course.id}`)?.size ?? 0,
      total_lessons:
        MOCK_COURSES_BY_ID.get(course.id)?.syllabus.flatMap((s) => s.lessons).length ?? 0,
      enrolled_at: enrollment.enrolled_at,
      updated_at: enrollment.updated_at,
    })),
    entitlements: entitlements.get(userId) ?? [],
    certificates: await listCertificates(userId),
    tickets: [...mockTickets.values()]
      .filter((t) => t.created_by === userId)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    notes: notes.get(userId) ?? [],
  });
}

export async function addStaffNote(
  userId: string,
  body: string,
  actor: SessionUser,
): Promise<StaffNote> {
  await guard(actor);
  manageable(actor, userId);
  if (!body.trim()) throw new MockDataError("validation_error", "A note cannot be empty.", 422);
  const note = {
    id: nextId("note"),
    author_name: actor.display_name,
    body: body.trim(),
    created_at: new Date().toISOString(),
  };
  notes.set(userId, [note, ...(notes.get(userId) ?? [])]);
  audit(actor, "user.note", userId, "Added a staff note.");
  return note;
}

export async function grantAccess(
  userId: string,
  grant: EntitlementGrant,
  actor: SessionUser,
): Promise<void> {
  await guard(actor);
  byId(userId);
  const others = (entitlements.get(userId) ?? []).filter((e) => e.product_id !== grant.product_id);
  entitlements.set(userId, [
    {
      product_id: grant.product_id,
      kind: grant.kind,
      active: true,
      granted_at: new Date().toISOString(),
      expires_at: grant.expires_at ?? null,
    },
    ...others,
  ]);
  audit(actor, "entitlement.grant", userId, `Granted access to ${grant.product_id}.`);
}

export async function revokeAccess(
  userId: string,
  productId: string,
  actor: SessionUser,
): Promise<void> {
  await guard(actor);
  const found = entitlements.get(userId)?.find((e) => e.product_id === productId && e.active);
  if (!found) throw new MockDataError("not_found", "Entitlement not found.", 404);
  found.active = false;
  audit(actor, "entitlement.revoke", userId, `Revoked access to ${productId}.`);
}

export async function listUserTags(actor: SessionUser): Promise<string[]> {
  await guard(actor);
  return [...new Set([...tags.values()].flatMap((set) => [...set]))].sort();
}

const cleanTag = (tag: string) => tag.trim().toLowerCase();
const isTag = (tag: string) => /^[a-z0-9][a-z0-9 _-]{0,39}$/.test(tag);

function addTags(userId: string, add: string[]): void {
  tags.set(userId, new Set([...(tags.get(userId) ?? []), ...add.map(cleanTag)]));
}

export async function bulkTagUsers(
  input: { user_ids: string[]; add?: string[]; remove?: string[] },
  actor: SessionUser,
): Promise<BulkResult> {
  await guard(actor);
  if (![...(input.add ?? []), ...(input.remove ?? [])].map(cleanTag).every(isTag)) {
    throw new MockDataError("validation_error", "Tags are 1-40 letters, digits, - or _.", 422);
  }
  const result: BulkResult = { updated: 0, skipped: [] };
  for (const userId of new Set(input.user_ids)) {
    try {
      manageable(actor, userId);
    } catch (error) {
      result.skipped.push({ user_id: userId, reason: (error as Error).message });
      continue;
    }
    for (const tag of input.remove ?? []) tags.get(userId)?.delete(cleanTag(tag));
    addTags(userId, input.add ?? []);
    result.updated += 1;
  }
  audit(actor, "user.tags", "bulk", `Tagged ${result.updated} user(s).`);
  return result;
}

export async function bulkEnrolUsers(
  input: { user_ids: string[]; course_id: string },
  actor: SessionUser,
): Promise<BulkResult> {
  await guard(actor);
  if (MOCK_COURSES_BY_ID.get(input.course_id)?.status !== "published") {
    throw new MockDataError("not_found", "Published course not found.", 404);
  }
  const result: BulkResult = { updated: 0, skipped: [] };
  for (const userId of new Set(input.user_ids)) {
    try {
      manageable(actor, userId);
      if (demoInactive.has(userId)) throw new Error("Account is deactivated.");
      if ((await listMyLearning(userId)).some((item) => item.course.id === input.course_id)) {
        throw new Error("Already enrolled.");
      }
      await enroll(input.course_id, userId);
      result.updated += 1;
    } catch (error) {
      result.skipped.push({ user_id: userId, reason: (error as Error).message });
    }
  }
  audit(actor, "user.bulk_enrol", input.course_id, `Enrolled ${result.updated} user(s).`);
  return result;
}

/** Spreadsheets run a cell that starts like a formula; a leading quote makes it text. */
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r\n]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export async function exportUsersCsv(filters: UserFilters, actor: SessionUser): Promise<string> {
  await guard(actor);
  const header = ["email", "name", "role", "status", "tags", "last_active_at", "created_at"];
  const lines = matching(filters).map((u) => [
    u.email,
    u.display_name,
    u.role,
    u.is_active ? "active" : "inactive",
    u.tags.join(";"),
    u.last_active_at ?? "",
    u.created_at,
  ]);
  audit(actor, "user.export", "users", `Exported ${lines.length} user(s).`);
  return [header, ...lines].map((line) => `${line.map(csvCell).join(",")}\r\n`).join("");
}

function passwordLink(userId: string): PasswordLink {
  for (const [token, owner] of passwordTokens) {
    if (owner === userId) passwordTokens.delete(token);
  }
  const token = nextId("demo");
  passwordTokens.set(token, userId);
  const origin = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
  return {
    url: `${origin}/set-password#token=${token}`,
    expires_at: new Date(Date.now() + 3 * DAY).toISOString(),
  };
}

export async function createPasswordLink(
  userId: string,
  actor: SessionUser,
): Promise<PasswordLink> {
  await guard(actor);
  manageable(actor, userId);
  if (!noPassword.has(userId) || demoInactive.has(userId)) {
    throw new MockDataError(
      "conflict",
      "This account already has a way to sign in, or is deactivated.",
      409,
    );
  }
  audit(actor, "user.password_link", userId, "Created a set-password link.");
  return passwordLink(userId);
}

/**
 * Public. The link usually opens in a new tab, where this memory is empty, so the demo accepts
 * any `demo-` token once per page load.
 */
export async function setPassword(token: string, password: string): Promise<void> {
  await delay(jitter(200));
  if (password.length < 8) {
    throw new MockDataError("validation_error", "Use at least 8 characters.", 422);
  }
  if (!token.startsWith("demo-") || spentTokens.has(token)) {
    throw new MockDataError("invalid_link", "This link is invalid or has expired.", 400);
  }
  spentTokens.add(token);
  const userId = passwordTokens.get(token);
  if (userId) noPassword.delete(userId);
}

const cells = (line: string): string[] =>
  [...line.matchAll(/(?:^|,)\s*("(?:[^"]|"")*"|[^,]*)/g)].map((match) =>
    match[1]!.trim().replace(/^"(.*)"$/, "$1").replaceAll('""', '"'),
  );

export async function importUsers(input: ImportInput, actor: SessionUser): Promise<ImportResult> {
  await guard(actor);
  // ponytail: one record per line; the backend's parser also handles quoted newlines.
  const [head = "", ...lines] = input.csv.replace(/^\uFEFF/, "").trim().split(/\r?\n/);
  const header = cells(head).map((name) => name.toLowerCase());
  if (!header.includes("email")) {
    throw new MockDataError("validation_error", "The CSV needs an `email` column.", 422);
  }
  if (lines.length > 500) {
    throw new MockDataError("validation_error", "Import at most 500 rows at a time.", 422);
  }
  if (input.course_id && MOCK_COURSES_BY_ID.get(input.course_id)?.status !== "published") {
    throw new MockDataError("not_found", "Published course not found.", 404);
  }
  const rows: ImportRow[] = [];
  for (const [index, line] of lines.entries()) {
    const values = cells(line);
    const value = (name: string) => values[header.indexOf(name)] ?? "";
    const email = value("email").toLowerCase();
    const result: ImportRow = {
      line: index + 2,
      email,
      status: "error",
      detail: null,
      user_id: null,
      password_link: null,
    };
    rows.push(result);
    const rowTags = value("tags").split(";").map(cleanTag).filter(Boolean);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !rowTags.every(isTag)) {
      result.detail = "Invalid email or tag.";
      continue;
    }
    let user = MOCK_ADMIN_USERS.find((u) => u.email === email);
    if (user && !canManage(actor, user)) {
      result.detail = "Only a super admin can manage admin accounts.";
      continue;
    }
    result.status = user ? "existing" : "created";
    if (!user) {
      user = {
        id: nextId("demo-user"),
        email,
        display_name: value("name") || value("display_name") || email.split("@")[0]!,
        avatar_url: null,
        role: "student",
      };
      MOCK_ADMIN_USERS.push(user);
      imported.set(user.id, new Date().toISOString());
      noPassword.add(user.id);
      result.password_link = passwordLink(user.id);
    }
    result.user_id = user.id;
    addTags(user.id, rowTags);
    if (input.course_id) {
      if (demoInactive.has(user.id)) result.detail = "Deactivated account: not enrolled.";
      else await enroll(input.course_id, user.id);
    }
  }
  audit(actor, "user.import", "users", `Imported ${rows.length} row(s).`);
  return { rows };
}

const withCount = (segment: Omit<Segment, "user_count">): Segment => ({
  ...segment,
  user_count: matching(segment.filters).length,
});

export async function listSegments(actor: SessionUser): Promise<Segment[]> {
  await guard(actor);
  return [...segments].sort((a, b) => a.name.localeCompare(b.name)).map(withCount);
}

export async function createSegment(
  name: string,
  filters: UserFilters,
  actor: SessionUser,
): Promise<Segment> {
  await guard(actor);
  const clean = name.trim();
  if (!clean) throw new MockDataError("validation_error", "Name the segment.", 422);
  if (segments.some((s) => s.name === clean)) {
    throw new MockDataError("conflict", "A segment with this name already exists.", 409);
  }
  const segment = {
    id: nextId("segment"),
    name: clean,
    filters: { ...filters },
    created_at: new Date().toISOString(),
  };
  segments.push(segment);
  audit(actor, "segment.create", segment.id, `Saved segment ${clean}.`);
  return withCount(segment);
}

export async function deleteSegment(segmentId: string, actor: SessionUser): Promise<void> {
  await guard(actor);
  const index = segments.findIndex((s) => s.id === segmentId);
  if (index < 0) throw new MockDataError("not_found", "Segment not found.", 404);
  segments.splice(index, 1);
  audit(actor, "segment.delete", segmentId, "Deleted a segment.");
}
