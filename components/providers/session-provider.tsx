"use client";

import * as React from "react";
import { toast } from "sonner";

import {
  clearAccessToken,
  getCurrentUser,
  login as backendLogin,
  logout as backendLogout,
  register as backendRegister,
} from "@/lib/api/client";
import type { ApiUser } from "@/lib/api/contracts";
import {
  isAdminRole,
  type LoginInput,
  type RegisterInput,
  type SessionState,
  type SessionUser,
} from "@/lib/contracts/session";
import {
  DEMO_STORAGE_KEYS,
  readDemoStorage,
  removeDemoStorage,
  subscribeDemoStorage,
  writeDemoStorage,
} from "@/lib/fixtures/store/storage";
import { AUTH_MODE } from "@/lib/config";
import {
  MOCK_ADMIN,
  MOCK_INSTRUCTOR,
  MOCK_INTERN,
  MOCK_LEARNER,
  MOCK_SUPER_ADMIN,
} from "@/lib/fixtures/seed/users";
import { MOCK_ADMIN_USERS } from "@/lib/fixtures/seed/admin";

interface MockAccount {
  user: SessionUser;
  password: string;
}

interface SessionContextValue {
  session: SessionState;
  /** True while the initial server session is resolving. */
  isLoading: boolean;
  user: SessionUser | null;
  /** UI hint only for the frontend demo. */
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isInstructor: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  /** Re-read the signed-in user, after something changed their role. */
  refresh: () => Promise<void>;
}

const SessionContext = React.createContext<SessionContextValue | null>(null);

const DEFAULT_ACCOUNTS: MockAccount[] = [
  { user: MOCK_LEARNER, password: "demo123" },
  { user: MOCK_ADMIN, password: "admin123" },
  { user: MOCK_INSTRUCTOR, password: "instructor123" },
  { user: MOCK_SUPER_ADMIN, password: "superadmin123" },
  { user: MOCK_INTERN, password: "intern123" },
];

function toSessionUser(user: ApiUser): SessionUser {
  return {
    id: user.id,
    display_name: user.display_name,
    email: user.email,
    avatar_url: null,
    role: user.role,
  };
}

function accounts(): MockAccount[] {
  const stored = readDemoStorage<MockAccount[] | null>(
    DEMO_STORAGE_KEYS.authAccounts,
    null,
  );
  if (!stored || !Array.isArray(stored) || stored.length === 0) {
    return DEFAULT_ACCOUNTS;
  }
  const emails = new Set(stored.map((a) => a.user.email));
  const merged = [...stored];
  for (const def of DEFAULT_ACCOUNTS) {
    if (!emails.has(def.user.email)) merged.push(def);
  }
  return merged;
}

function createUser(input: RegisterInput): SessionUser {
  return {
    id: crypto.randomUUID(),
    display_name: input.display_name.trim(),
    email: input.email.trim().toLowerCase(),
    avatar_url: null,
    role: "student",
  };
}

function persistSession(user: SessionUser): void {
  writeDemoStorage(DEMO_STORAGE_KEYS.authSession, user);
}

export function restoreDemoSession(): SessionUser | null {
  return readDemoStorage<SessionUser | null>(DEMO_STORAGE_KEYS.authSession, null);
}

export function clearDemoSession(): void {
  removeDemoStorage(DEMO_STORAGE_KEYS.authSession);
}

export function authenticateDemoAccount(input: LoginInput): SessionUser {
  const account = accounts().find(
    (candidate) => candidate.user.email === input.email.trim().toLowerCase(),
  );
  if (!account || account.password !== input.password) {
    throw new Error("Invalid email or password.");
  }
  persistSession(account.user);
  return account.user;
}

export function registerDemoAccount(input: RegisterInput): SessionUser {
  const normalizedEmail = input.email.trim().toLowerCase();
  if (accounts().some((candidate) => candidate.user.email === normalizedEmail)) {
    throw new Error("An account with that email already exists.");
  }
  const user = createUser({ ...input, email: normalizedEmail });
  writeDemoStorage(DEMO_STORAGE_KEYS.authAccounts, [
    ...accounts(),
    { user, password: input.password },
  ]);
  persistSession(user);
  return user;
}

export function roleFlagsForUser(user: SessionUser | null) {
  return {
    isAdmin: isAdminRole(user?.role),
    isSuperAdmin: user?.role === "super_admin",
    isInstructor: user?.role === "author" || isAdminRole(user?.role),
  };
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<SessionState>({ status: "loading", user: null });

  React.useEffect(() => {
    if (AUTH_MODE === "backend") {
      let cancelled = false;
      void getCurrentUser()
        .then((user) => {
          if (!cancelled) setSession({ status: "authenticated", user: toSessionUser(user) });
        })
        .catch(() => {
          if (!cancelled) setSession({ status: "anonymous", user: null });
        });
      return () => {
        cancelled = true;
      };
    }

    const restore = () => {
      const user = restoreDemoSession();
      setSession(user ? { status: "authenticated", user } : { status: "anonymous", user: null });
    };
    restore();
    return subscribeDemoStorage(restore);
  }, []);

  const login = React.useCallback(
    async (input: LoginInput) => {
      if (AUTH_MODE === "backend") {
        const result = await backendLogin(input);
        const user = toSessionUser(result.user);
        setSession({ status: "authenticated", user });
        toast.success(`Welcome back, ${user.display_name}.`);
        return;
      }

      const user = authenticateDemoAccount(input);
      setSession({ status: "authenticated", user });
      toast.success(`Welcome back, ${user.display_name}.`);
    },
    [],
  );

  const register = React.useCallback(
    async (input: RegisterInput) => {
      if (AUTH_MODE === "backend") {
        const result = await backendRegister(input);
        const user = toSessionUser(result.user);
        setSession({ status: "authenticated", user });
        toast.success("Account created — welcome to Zapsters.");
        return;
      }

      const user = registerDemoAccount(input);
      setSession({ status: "authenticated", user });
      toast.success("Account created — welcome to Zapsters.");
    },
    [],
  );

  const logout = React.useCallback(async () => {
    if (AUTH_MODE === "backend") {
      try {
        await backendLogout();
      } finally {
        clearAccessToken();
        setSession({ status: "anonymous", user: null });
        toast.info("Signed out.");
      }
      return;
    }

    clearDemoSession();
    setSession({ status: "anonymous", user: null });
    toast.info("Signed out.");
  }, []);

  const refresh = React.useCallback(async () => {
    if (AUTH_MODE === "backend") {
      const user = toSessionUser(await getCurrentUser());
      setSession({ status: "authenticated", user });
      return;
    }
    const user = restoreDemoSession();
    const role = MOCK_ADMIN_USERS.find((u) => u.id === user?.id)?.role;
    if (!user || !role) return;
    persistSession({ ...user, role });
    setSession({ status: "authenticated", user: { ...user, role } });
  }, []);

  const value = React.useMemo<SessionContextValue>(
    () => ({
      session: session ?? { status: "loading", user: null },
      isLoading: session.status === "loading",
      user: session?.user ?? null,
      ...roleFlagsForUser(session?.user ?? null),
      login,
      register,
      logout,
      refresh,
    }),
    [session, login, register, logout, refresh],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = React.useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used within <SessionProvider>");
  }
  return ctx;
}
