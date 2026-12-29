/**
 * Demo account service: everything stays in this browser. No email is sent, so reset and verify
 * links are written to the console.
 */
import {
  DEFAULT_PREFERENCES,
  type Account,
  type AccountSession,
  type Onboarding,
  type Preferences,
} from "@/lib/contracts/account";
import type { SessionUser } from "@/lib/contracts/session";
import {
  MOCK_ADMIN,
  MOCK_INSTRUCTOR,
  MOCK_INTERN,
  MOCK_LEARNER,
  MOCK_SUPER_ADMIN,
} from "@/lib/fixtures/seed/users";
import { MockDataError } from "@/lib/fixtures/services/errors";
import {
  DEMO_STORAGE_KEYS,
  readDemoStorage,
  writeDemoStorage,
} from "@/lib/fixtures/store/storage";

const KEY = "zapsters.demo.account.v1";
const SEEDED = [MOCK_LEARNER, MOCK_ADMIN, MOCK_INSTRUCTOR, MOCK_SUPER_ADMIN, MOCK_INTERN];

interface Stored {
  profiles: Record<string, { onboarding?: Onboarding; preferences?: Preferences; verified?: boolean }>;
  tokens: Record<string, { email: string; purpose: "reset" | "verify"; expires: number }>;
}

interface Login {
  user: SessionUser;
  password: string;
}

const read = () => readDemoStorage<Stored>(KEY, { profiles: {}, tokens: {} });
const logins = () => readDemoStorage<Login[]>(DEMO_STORAGE_KEYS.authAccounts, []);
const findLogin = (email: string) => logins().find((a) => a.user.email === email);

function setPassword(user: SessionUser, password: string): void {
  writeDemoStorage(DEMO_STORAGE_KEYS.authAccounts, [
    { user, password },
    ...logins().filter((a) => a.user.email !== user.email),
  ]);
}

function issue(email: string, purpose: "reset" | "verify"): void {
  const store = read();
  const token = crypto.randomUUID();
  store.tokens[token] = { email, purpose, expires: Date.now() + 60 * 60_000 };
  writeDemoStorage(KEY, store);
  console.info(`${window.location.origin}/${purpose}#token=${token}`);
}

/** Single use: the token is removed before anything happens with it. */
function spend(token: string, purpose: "reset" | "verify", email?: string): string {
  const store = read();
  const found = store.tokens[token];
  if (
    !found ||
    found.purpose !== purpose ||
    found.expires < Date.now() ||
    (email && found.email !== email)
  ) {
    throw new MockDataError("invalid_link", "This link is invalid or has expired.", 400);
  }
  delete store.tokens[token];
  writeDemoStorage(KEY, store);
  return found.email;
}

// ponytail: the seeded logins' passwords live in the session provider, so a seeded account
// accepts any current password here until it has been changed once. Demo only.
function checkPassword(user: SessionUser, password: string): void {
  const login = findLogin(user.email);
  if (!password || (login && login.password !== password)) {
    throw new MockDataError("wrong_password", "Incorrect password.", 403);
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  const address = email.trim().toLowerCase();
  if (findLogin(address) || SEEDED.some((u) => u.email === address)) issue(address, "reset");
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const email = spend(token, "reset");
  const user = findLogin(email)?.user ?? SEEDED.find((u) => u.email === email);
  if (user) setPassword(user, password);
}

export async function requestVerification(user: SessionUser): Promise<void> {
  issue(user.email, "verify");
}

export async function verifyEmail(token: string, user: SessionUser): Promise<void> {
  spend(token, "verify", user.email);
  const store = read();
  store.profiles[user.id] = { ...store.profiles[user.id], verified: true };
  writeDemoStorage(KEY, store);
}

export async function changePassword(
  current: string,
  next: string,
  user: SessionUser,
): Promise<void> {
  checkPassword(user, current);
  setPassword(user, next);
}

export async function listSessions(): Promise<AccountSession[]> {
  const now = new Date().toISOString();
  return [
    { id: "demo", user_agent: navigator.userAgent, created_at: now, last_seen_at: now, current: true },
  ];
}

export async function getAccount(user: SessionUser): Promise<Account> {
  const profile = read().profiles[user.id];
  return {
    email: user.email,
    email_verified: profile?.verified ?? false,
    has_password: true,
    onboarding: profile?.onboarding ?? null,
    preferences: profile?.preferences ?? DEFAULT_PREFERENCES,
  };
}

export async function saveOnboarding(input: Onboarding, user: SessionUser): Promise<Account> {
  const store = read();
  const profile = store.profiles[user.id];
  store.profiles[user.id] = {
    ...profile,
    onboarding: input,
    preferences: profile?.preferences ?? { ...DEFAULT_PREFERENCES, default_format: input.format },
  };
  writeDemoStorage(KEY, store);
  return getAccount(user);
}

export async function savePreferences(input: Preferences, user: SessionUser): Promise<Account> {
  const store = read();
  store.profiles[user.id] = { ...store.profiles[user.id], preferences: input };
  writeDemoStorage(KEY, store);
  return getAccount(user);
}

export async function exportData(user: SessionUser): Promise<Record<string, unknown>> {
  return { account: user, ...read().profiles[user.id] };
}

export async function deleteAccount(password: string, user: SessionUser): Promise<void> {
  checkPassword(user, password);
  const store = read();
  delete store.profiles[user.id];
  writeDemoStorage(KEY, store);
  writeDemoStorage(
    DEMO_STORAGE_KEYS.authAccounts,
    logins().filter((a) => a.user.email !== user.email),
  );
}
