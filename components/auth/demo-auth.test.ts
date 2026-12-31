import { afterEach, describe, expect, it, vi } from "vitest";

import { safeNext } from "@/components/auth/safe-redirect";
import { isPublicRoute } from "@/components/providers/auth-guard";
import {
  authenticateDemoAccount,
  clearDemoSession,
  registerDemoAccount,
  restoreDemoSession,
  roleFlagsForUser,
} from "@/components/providers/session-provider";
import { DEMO_STORAGE_KEYS, subscribeDemoStorage } from "@/lib/fixtures/store/storage";

function installMemoryWindow() {
  const store = new Map<string, string>();
  const listeners = new Map<string, Set<EventListener>>();

  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  } as Storage;

  const windowStub = {
    localStorage,
    addEventListener: (type: string, listener: EventListener) => {
      const set = listeners.get(type) ?? new Set<EventListener>();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener: (type: string, listener: EventListener) => {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent: (event: Event) => {
      for (const listener of listeners.get(event.type) ?? []) {
        listener(event);
      }
      return true;
    },
  } as unknown as Window & typeof globalThis;

  vi.stubGlobal("window", windowStub);
  if (typeof CustomEvent === "undefined") {
    vi.stubGlobal(
      "CustomEvent",
      class {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
    );
  }
  return { store, windowStub };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("safeNext redirect sanitization", () => {
  it("allows normalized same-origin relative paths with query and hash", () => {
    expect(safeNext("/courses/123/learn?lesson=2#notes")).toBe(
      "/courses/123/learn?lesson=2#notes",
    );
    expect(safeNext("/admin/users")).toBe("/admin/users");
  });

  it("falls back to /dashboard for open-redirect and malformed values", () => {
    expect(safeNext(undefined)).toBe("/dashboard");
    expect(safeNext("")).toBe("/dashboard");
    expect(safeNext("https://evil.example/phish")).toBe("/dashboard");
    expect(safeNext("//evil.example")).toBe("/dashboard");
    expect(safeNext("/\\evil.example")).toBe("/dashboard");
    expect(safeNext("/%2f/evil.example")).toBe("/dashboard");
    expect(safeNext("/dashboard\nSet-Cookie:x=1")).toBe("/dashboard");
  });
});

describe("AuthGuard route protection", () => {
  it("keeps intended public discovery and verification routes accessible", () => {
    for (const path of [
      "/",
      "/offline",
      "/faq",
      "/courses",
      "/labs",
      "/learning-paths",
      "/mentors",
      "/mentors/mentor-1",
      "/rank/verify/cred-abc",
    ]) {
      expect(isPublicRoute(path), path).toBe(true);
    }
  });

  it("protects workspace, learning player, notebook, session, checkout, and admin routes", () => {
    for (const path of [
      "/dashboard",
      "/courses/course-123",
      "/labs/lab-123",
      "/learning-paths/path-1",
      "/courses/course-123/learn",
      "/labs/lab-123/notebook",
      "/labs/lab-123/session/sess-1",
      "/judge",
      "/judge/p-two-sum",
      "/assessments",
      "/cart",
      "/checkout/cs-1",
      "/profile",
      "/support",
      "/instructor",
      "/admin",
      "/admin/users",
    ]) {
      expect(isPublicRoute(path), path).toBe(false);
    }
  });
});

describe("demo authentication lifecycle and roles", () => {
  it("authenticates all four built-in demo accounts and persists session", () => {
    const { store } = installMemoryWindow();

    const cases = [
      ["  DEMO@ZAPSTERS.DEV ", "demo123", "student", { isAdmin: false, isSuperAdmin: false, isInstructor: false }],
      ["instructor@zapsters.dev", "instructor123", "author", { isAdmin: false, isSuperAdmin: false, isInstructor: true }],
      ["admin@zapsters.dev", "admin123", "admin", { isAdmin: true, isSuperAdmin: false, isInstructor: true }],
      ["superadmin@zapsters.dev", "superadmin123", "super_admin", { isAdmin: true, isSuperAdmin: true, isInstructor: true }],
    ] as const;

    for (const [email, password, expectedRole, expectedFlags] of cases) {
      const user = authenticateDemoAccount({ email, password });
      expect(user.role).toBe(expectedRole);
      expect(roleFlagsForUser(user)).toEqual(expectedFlags);
      expect(restoreDemoSession()?.email).toBe(user.email);
      expect(store.get(DEMO_STORAGE_KEYS.authSession)).toBeTruthy();

      clearDemoSession();
      expect(restoreDemoSession()).toBeNull();
    }
  });

  it("rejects invalid demo passwords", () => {
    installMemoryWindow();
    expect(() =>
      authenticateDemoAccount({ email: "demo@zapsters.dev", password: "wrong" }),
    ).toThrow(/Invalid email or password/i);
  });

  it("registers a new demo user, blocks duplicates, and syncs across tabs", () => {
    const { store, windowStub } = installMemoryWindow();

    const syncEvents: string[] = [];
    const unsubscribe = subscribeDemoStorage(() => {
      syncEvents.push(restoreDemoSession()?.email ?? "anonymous");
    });

    const created = registerDemoAccount({
      display_name: "Ada Learner",
      email: "Ada@Zapsters.dev",
      password: "Password1!",
    });

    expect(created.email).toBe("ada@zapsters.dev");
    expect(created.role).toBe("student");
    expect(restoreDemoSession()?.id).toBe(created.id);
    expect(syncEvents).toContain("ada@zapsters.dev");

    // Duplicate registration must fail
    expect(() =>
      registerDemoAccount({
        display_name: "Ada 2",
        email: "ada@zapsters.dev",
        password: "Password1!",
      }),
    ).toThrow(/already exists/i);

    // Cross-tab storage event clears session when another tab logs out
    store.delete(DEMO_STORAGE_KEYS.authSession);
    windowStub.dispatchEvent({ type: "storage" } as Event);
    expect(syncEvents.at(-1)).toBe("anonymous");

    unsubscribe();
  });
});
