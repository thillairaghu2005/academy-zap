import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import type { Account, AccountSession, Onboarding, Preferences } from "@/lib/contracts/account";

const formatSchema = z.enum(["watch", "read"]);

const accountSchema = z.object({
  email: z.string(),
  email_verified: z.boolean(),
  has_password: z.boolean(),
  onboarding: z
    .object({
      goal: z.enum([
        "cyber_security",
        "web_development",
        "ai_ml",
        "cloud",
        "data_science",
        "game_dev",
        "interview_prep",
      ]),
      level: z.enum(["beginner", "intermediate", "advanced"]),
      hours_per_week: z.number(),
      format: formatSchema,
    })
    .nullable(),
  preferences: z.object({
    default_format: formatSchema,
    playback_speed: z.number(),
    captions: z.boolean(),
    font_size: z.enum(["default", "large", "larger"]),
    reduced_motion: z.boolean(),
  }),
});

const sessionsSchema = z.array(
  z.object({
    id: z.string(),
    user_agent: z.string(),
    created_at: z.string(),
    last_seen_at: z.string(),
    current: z.boolean(),
  }),
);

async function send(path: string, method: string, body?: unknown): Promise<void> {
  await apiRequest(path, z.undefined(), {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export const requestPasswordResetFromApi = (email: string) =>
  send("/auth/password-reset/request", "POST", { email });
export const resetPasswordFromApi = (token: string, password: string) =>
  send("/auth/password-reset/confirm", "POST", { token, password });
export const requestVerificationFromApi = () => send("/auth/verify-email/request", "POST");
export const verifyEmailFromApi = (token: string) =>
  send("/auth/verify-email/confirm", "POST", { token });
export const changePasswordFromApi = (current_password: string, new_password: string) =>
  send("/auth/password", "POST", { current_password, new_password });

export const listSessionsFromApi = (): Promise<AccountSession[]> =>
  apiRequest("/auth/sessions", sessionsSchema);
export const revokeSessionFromApi = (id: string) =>
  send(`/auth/sessions/${encodeURIComponent(id)}`, "DELETE");
export const revokeOtherSessionsFromApi = () => send("/auth/sessions/revoke-others", "POST");

export const getAccountFromApi = (): Promise<Account> => apiRequest("/me/account", accountSchema);
export const saveOnboardingFromApi = (input: Onboarding): Promise<Account> =>
  apiRequest("/me/account/onboarding", accountSchema, {
    method: "PUT",
    body: JSON.stringify(input),
  });
export const savePreferencesFromApi = (input: Preferences): Promise<Account> =>
  apiRequest("/me/account/preferences", accountSchema, {
    method: "PUT",
    body: JSON.stringify(input),
  });
export const exportDataFromApi = () =>
  apiRequest("/me/account/export", z.record(z.string(), z.unknown()));
export const deleteAccountFromApi = (password: string | null) =>
  send("/me/account/delete", "POST", { password });
