import { describe, expect, it } from "vitest";

import { formatTimeAgo } from "@/lib/format";

describe("formatTimeAgo", () => {
  const now = Date.parse("2026-12-16T00:00:00Z");

  it("formats sub-minute, minute, hour, and day intervals", () => {
    expect(formatTimeAgo("2026-12-15T23:59:35Z", { nowMs: now })).toBe("just now");
    expect(formatTimeAgo("2026-12-15T23:59:35Z", { nowMs: now, compactSeconds: true })).toBe("25s ago");
    expect(formatTimeAgo("2026-12-15T23:55:00Z", { nowMs: now })).toBe("5m ago");
    expect(formatTimeAgo("2026-12-15T21:00:00Z", { nowMs: now })).toBe("3h ago");
    expect(formatTimeAgo("2026-12-14T00:00:00Z", { nowMs: now })).toBe("2d ago");
  });
});
