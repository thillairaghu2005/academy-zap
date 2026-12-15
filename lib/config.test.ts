import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
});

describe("lib/config auth mode & production guard", () => {
  it("defaults AUTH_MODE to demo when env vars are unset", async () => {
    const config = await import("@/lib/config");
    expect(config.AUTH_MODE).toBe("demo");
    expect(config.DEMO_MODE).toBe(false);
  });

  it("rejects invalid NEXT_PUBLIC_AUTH_MODE values instead of silently falling back to demo", async () => {
    vi.stubEnv("NEXT_PUBLIC_AUTH_MODE", "Backend");
    await expect(import("@/lib/config")).rejects.toThrow(/NEXT_PUBLIC_AUTH_MODE/i);
  });

  it("throws in production when NEXT_PUBLIC_ALLOW_DEMO is explicitly false and auth mode is not backend", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_ALLOW_DEMO", "false");
    await expect(import("@/lib/config")).rejects.toThrow(/NEXT_PUBLIC_ALLOW_DEMO/);
  });

  it("throws in production when NEXT_PUBLIC_AUTH_MODE=demo without NEXT_PUBLIC_ALLOW_DEMO=true", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_AUTH_MODE", "demo");
    await expect(import("@/lib/config")).rejects.toThrow(/NEXT_PUBLIC_ALLOW_DEMO=true/);
  });

  it("allows production demo mode when NEXT_PUBLIC_ALLOW_DEMO=true", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_AUTH_MODE", "demo");
    vi.stubEnv("NEXT_PUBLIC_ALLOW_DEMO", "true");
    const config = await import("@/lib/config");
    expect(config.AUTH_MODE).toBe("demo");
  });
});
