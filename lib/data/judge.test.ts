import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("real judge API client", () => {
  it("queries /problems and validates response payloads with Zod", async () => {
    vi.stubEnv("ZAPSTERS_API_URL", "https://api.example.test");
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify([{ invalid: true }]), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const realJudge = await import("@/lib/data/judge");
    await expect(realJudge.listProblems()).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.test/api/v1/problems",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("opens SSE stream via /api/backend proxy in browser context", async () => {
    const eventSources: string[] = [];
    class FakeEventSource {
      url: string;
      constructor(url: string) {
        this.url = url;
        eventSources.push(url);
      }
      addEventListener() {}
      close() {}
    }

    vi.stubGlobal("window", { location: { origin: "https://app.example.test" } });
    vi.stubGlobal("EventSource", FakeEventSource);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ ticket: "ticket-0123456789abcdef" }), { status: 200 }),
      ),
    );

    const realJudge = await import("@/lib/data/judge");
    const cleanup = await realJudge.subscribeToJudgeResult(
      "11111111-1111-4111-8111-111111111111",
      () => {},
    );
    cleanup();

    expect(eventSources[0]).toBe(
      "/api/backend/judge/submissions/11111111-1111-4111-8111-111111111111/stream?ticket=ticket-0123456789abcdef",
    );
  });
});
