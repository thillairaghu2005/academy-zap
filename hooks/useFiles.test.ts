import { afterEach, describe, expect, it, vi } from "vitest";

import { persistIDEFiles } from "@/hooks/useFiles";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useFiles storage persistence", () => {
  it("ignores QuotaExceededError / storage exceptions without crashing", () => {
    vi.stubGlobal("window", {
      localStorage: {
        setItem: () => {
          throw new Error("QuotaExceededError");
        },
      },
    });

    expect(() =>
      persistIDEFiles("ide:files", {
        files: [],
        openFiles: [],
        activeFile: "",
      }),
    ).not.toThrow();
  });
});
