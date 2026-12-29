/**
 * Account data boundary: the FastAPI routes in backend mode, the demo engine otherwise.
 * `user` is only used by the demo; the backend takes identity from the token.
 */
import * as api from "@/lib/api/account";
import { AUTH_MODE } from "@/lib/config";
import type { Account, AccountSession, Onboarding, Preferences } from "@/lib/contracts/account";
import type { SessionUser } from "@/lib/contracts/session";
import * as demo from "./engines/account";

const backend = AUTH_MODE === "backend";

export function requestPasswordReset(email: string): Promise<void> {
  return backend ? api.requestPasswordResetFromApi(email) : demo.requestPasswordReset(email);
}

export function resetPassword(token: string, password: string): Promise<void> {
  return backend ? api.resetPasswordFromApi(token, password) : demo.resetPassword(token, password);
}

export function requestVerification(user: SessionUser): Promise<void> {
  return backend ? api.requestVerificationFromApi() : demo.requestVerification(user);
}

export function verifyEmail(token: string, user: SessionUser): Promise<void> {
  return backend ? api.verifyEmailFromApi(token) : demo.verifyEmail(token, user);
}

export function changePassword(current: string, next: string, user: SessionUser): Promise<void> {
  return backend ? api.changePasswordFromApi(current, next) : demo.changePassword(current, next, user);
}

export function listSessions(): Promise<AccountSession[]> {
  return backend ? api.listSessionsFromApi() : demo.listSessions();
}

export function revokeSession(id: string): Promise<void> {
  return backend ? api.revokeSessionFromApi(id) : Promise.resolve();
}

export function revokeOtherSessions(): Promise<void> {
  return backend ? api.revokeOtherSessionsFromApi() : Promise.resolve();
}

export function getAccount(user: SessionUser): Promise<Account> {
  return backend ? api.getAccountFromApi() : demo.getAccount(user);
}

export function saveOnboarding(input: Onboarding, user: SessionUser): Promise<Account> {
  return backend ? api.saveOnboardingFromApi(input) : demo.saveOnboarding(input, user);
}

export function savePreferences(input: Preferences, user: SessionUser): Promise<Account> {
  return backend ? api.savePreferencesFromApi(input) : demo.savePreferences(input, user);
}

export function exportData(user: SessionUser): Promise<Record<string, unknown>> {
  return backend ? api.exportDataFromApi() : demo.exportData(user);
}

export function deleteAccount(password: string, user: SessionUser): Promise<void> {
  return backend ? api.deleteAccountFromApi(password || null) : demo.deleteAccount(password, user);
}
