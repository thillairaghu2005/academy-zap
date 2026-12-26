import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import { apiUserSchema } from "@/lib/api/contracts";
import { AUTH_MODE } from "@/lib/config";
import type { SessionRole, SessionUser } from "@/lib/contracts/session";
import { listAdminUsers, setUserRole } from "@/lib/fixtures/services/admin";

/** Data boundary for the users screen: GET /admin/users and PATCH /admin/users/{id}. */

export const USERS_PAGE_SIZE = 10;

export type AdminUser = Pick<SessionUser, "id" | "email" | "display_name" | "role"> & {
  is_active: boolean;
};

export interface UsersQuery {
  search: string;
  /** A role, or "all". */
  role: string;
  page: number;
}

export type UserPatch = { role: SessionRole } | { is_active: boolean };

const userPageSchema = z.object({ items: z.array(apiUserSchema), total: z.number() });

// ponytail: demo fixtures have no is_active, so it lives in memory and does not block demo login.
const demoInactive = new Set<string>();
const demoUser = (u: SessionUser): AdminUser => ({ ...u, is_active: !demoInactive.has(u.id) });

export async function listUsers({ search, role, page }: UsersQuery) {
  const offset = (page - 1) * USERS_PAGE_SIZE;
  if (AUTH_MODE === "backend") {
    const params = new URLSearchParams({ limit: String(USERS_PAGE_SIZE), offset: String(offset) });
    if (search) params.set("search", search);
    if (role !== "all") params.set("role", role);
    return apiRequest(`/admin/users?${params}`, userPageSchema);
  }
  const needle = search.toLowerCase();
  const matches = (await listAdminUsers()).filter(
    (u) =>
      (role === "all" || u.role === role) &&
      `${u.display_name} ${u.email}`.toLowerCase().includes(needle),
  );
  return {
    items: matches.slice(offset, offset + USERS_PAGE_SIZE).map(demoUser),
    total: matches.length,
  };
}

export async function updateUser(
  user: AdminUser,
  patch: UserPatch,
  actor: SessionUser,
): Promise<AdminUser> {
  if (AUTH_MODE === "backend") {
    return apiRequest(`/admin/users/${user.id}`, apiUserSchema, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  }
  if ("role" in patch) return demoUser(await setUserRole(user.id, patch.role, actor));
  if (patch.is_active) demoInactive.delete(user.id);
  else demoInactive.add(user.id);
  return { ...user, ...patch };
}
