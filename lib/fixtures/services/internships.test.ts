import { describe, expect, it } from "vitest";

import { MOCK_ADMIN, MOCK_INSTRUCTOR, MOCK_INTERN, MOCK_LEARNER } from "@/lib/fixtures/seed/users";

import * as demo from "./engines/internships";

describe("demo internships", () => {
  it("keeps staff data and other people's work private, and certifies once", async () => {
    const [mine] = await demo.listMyApplications(MOCK_LEARNER);
    expect(mine).not.toHaveProperty("rating");
    expect(mine).not.toHaveProperty("notes");
    await expect(demo.getMyResumeUrl(MOCK_INTERN, mine!.id)).rejects.toMatchObject({
      status: 404,
    });
    await expect(demo.listReviewQueue(MOCK_LEARNER)).rejects.toMatchObject({ status: 403 });
    await expect(demo.getWorkspace(MOCK_LEARNER, "int-backend")).rejects.toMatchObject({
      status: 404,
    });

    const scores = [
      { name: "Code quality", score: 9 },
      { name: "Communication", score: 8 },
    ];
    const program = await demo.getProgram(MOCK_ADMIN, "int-backend");
    await demo.saveProgram(MOCK_ADMIN, { ...program, min_checkins: 1 }, program.id);
    await demo.reviewSubmission(MOCK_INSTRUCTOR, "sub-algo", { decision: "approved" });
    const task = await demo.submitTask(MOCK_INTERN, "int-backend", "task-api", {
      kind: "url",
      url: "https://example.com/api",
    });
    await demo.reviewSubmission(MOCK_INSTRUCTOR, task.submissions[0]!.id, {
      decision: "approved",
    });
    await demo.evaluateIntern(MOCK_INSTRUCTOR, "app-intern", "final", { scores });
    const first = await demo.getMyCompletion(MOCK_INTERN, "int-backend");
    const second = await demo.getMyCompletion(MOCK_INTERN, "int-backend");
    expect(first.complete).toBe(true);
    expect(second.certificate).toEqual(first.certificate);
    expect(demo.verifyCertificate(first.certificate!.credential_id)?.status).toBe("verified");
  }, 20_000);
});
