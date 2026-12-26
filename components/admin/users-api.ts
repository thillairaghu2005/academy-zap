import { apiRequest } from "@/lib/api/client";
import { apiUserSchema } from "@/lib/api/contracts";
import { AUTH_MODE } from "@/lib/config";
import type { SessionRole, SessionUser } from "@/lib/contracts/session";
import { setUserRole } from "@/lib/fixtures/services/admin";
import { demoInactive } from "@/lib/fixtures/services/engines/customers";

/** Data boundary for the users screen: PATCH /admin/users/{id}. */

export type AdminUser = Pick<SessionUser, "id" | "email" | "display_name" | "role"> & {
  is_active: boolean;
};

export type UserPatch = { role: SessionRole } | { is_active: boolean };

const demoUser = (u: SessionUser): AdminUser => ({ ...u, is_active: !demoInactive.has(u.id) });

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
