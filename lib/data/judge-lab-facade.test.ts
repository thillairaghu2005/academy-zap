import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("judge-facade and lab-facade standalone demo mode", () => {
  it("uses demo judge data in AUTH_MODE=demo even when NEXT_PUBLIC_DEMO_MODE=false", async () => {
    vi.stubEnv("NEXT_PUBLIC_AUTH_MODE", "demo");
    vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "false");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const judgeFacade = await import("@/lib/data/judge-facade");
    const problems = await judgeFacade.listProblems();

    expect(problems.length).toBeGreaterThan(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("uses demo lab data in AUTH_MODE=demo even when NEXT_PUBLIC_DEMO_MODE=false", async () => {
    vi.stubEnv("NEXT_PUBLIC_AUTH_MODE", "demo");
    vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "false");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const labFacade = await import("@/lib/data/lab-facade");
    const labs = await labFacade.listLabs();

    expect(labs.length).toBeGreaterThan(0);
    expect(labs[0]).toBeDefined();
    const detail = await labFacade.getLab(labs[0]!.id);
    expect(detail.id).toBe(labs[0]!.id);
    expect(detail.notebook).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("routes to real APIs when NEXT_PUBLIC_AUTH_MODE=backend", async () => {
    vi.stubEnv("NEXT_PUBLIC_AUTH_MODE", "backend");
    vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "false");
    vi.stubEnv("ZAPSTERS_API_URL", "https://api.example.test");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const judgeFacade = await import("@/lib/data/judge-facade");
    const problems = await judgeFacade.listProblems();

    expect(problems).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
