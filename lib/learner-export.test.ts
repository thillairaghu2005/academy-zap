import { describe, expect, it } from "vitest";

import { toIcs } from "@/lib/learner-export";

describe("toIcs", () => {
  it("writes all-day and timed events with escaped text", () => {
    const base = { detail: "a, b; c\nd", href: "/" };
    const ics = toIcs([
      { ...base, id: "1", title: "Due", date: "2026-01-05" },
      { ...base, id: "2", title: "Call", date: "2026-01-06T10:30:00+00:00" },
    ]);
    expect(ics).toContain("DTSTART;VALUE=DATE:20260105\r\n");
    expect(ics).toContain("DTSTART:20260106T103000Z\r\n");
    expect(ics).toContain("DESCRIPTION:a\\, b\\; c\\nd\r\n");
  });
});
