import { expect, it, vi } from "vitest";

import { submitAnswerToApi } from "@/lib/api/assessments";
import { apiRequest } from "@/lib/api/client";

vi.mock("@/lib/api/client", () => ({ apiRequest: vi.fn() }));

it("sends only the fields the submit endpoint accepts", async () => {
  const answer = { type: "mcq", option_index: 1 };
  await submitAnswerToApi({
    attempt_id: "a",
    question_id: "q",
    user_id: "u",
    type: "mcq",
    answer,
    time_spent_ms: 5,
  });
  const body = vi.mocked(apiRequest).mock.calls[0]?.[2]?.body;
  expect(JSON.parse(String(body))).toEqual({ question_id: "q", option_index: 1, time_spent_ms: 5 });
});
