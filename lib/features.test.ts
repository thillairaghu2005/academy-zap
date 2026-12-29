import { describe, expect, it } from "vitest";

import { isAvailable } from "@/lib/features";

describe("isAvailable", () => {
  it("hides fixture-only routes against the real backend", () => {
    for (const href of ["/mentors", "/mentors/x", "/cart", "/checkout/cs-1", "/profile?tab=a", "/labs/a/session/b"]) {
      expect(isAvailable(href, true), href).toBe(false);
    }
  });

  it("keeps real routes, and everything in demo mode", () => {
    for (const href of ["/courses", "/labs", "/labs/a/notebook", "/admin/audit", "/certificates", "/cartography"]) {
      expect(isAvailable(href, true), href).toBe(true);
    }
    expect(isAvailable("/mentors", false)).toBe(true);
  });
});
