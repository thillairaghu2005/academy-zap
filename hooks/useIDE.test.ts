import { describe, expect, it, vi } from "vitest";

import { isTrustedSandboxResultEvent } from "@/hooks/useIDE";

describe("IDE sandbox postMessage verification", () => {
  it("accepts opaque-origin ('null') replies from the sandbox iframe when source and pending runId match", () => {
    const fakeFrameWindow = {} as Window;
    const pendingRuns = new Map<string, (entries: unknown[]) => void>([
      ["run-123", vi.fn()],
    ]);

    const accepted = isTrustedSandboxResultEvent(
      {
        source: fakeFrameWindow,
        origin: "null",
        data: {
          type: "ide-run-result",
          runId: "run-123",
          entries: [{ level: "log", text: "hello" }],
        },
      } as MessageEvent<unknown>,
      fakeFrameWindow,
      "https://app.example.test",
      pendingRuns,
    );

    expect(accepted).toBe(true);
  });

  it("rejects replies from a different window source or unknown runId", () => {
    const fakeFrameWindow = {} as Window;
    const otherWindow = {} as Window;
    const pendingRuns = new Map<string, (entries: unknown[]) => void>([
      ["run-123", vi.fn()],
    ]);

    expect(
      isTrustedSandboxResultEvent(
        {
          source: otherWindow,
          origin: "null",
          data: { type: "ide-run-result", runId: "run-123", entries: [] },
        } as MessageEvent<unknown>,
        fakeFrameWindow,
        "https://app.example.test",
        pendingRuns,
      ),
    ).toBe(false);

    expect(
      isTrustedSandboxResultEvent(
        {
          source: fakeFrameWindow,
          origin: "null",
          data: { type: "ide-run-result", runId: "forged-run", entries: [] },
        } as MessageEvent<unknown>,
        fakeFrameWindow,
        "https://app.example.test",
        pendingRuns,
      ),
    ).toBe(false);
  });
});
