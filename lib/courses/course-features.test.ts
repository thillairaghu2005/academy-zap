import { describe, expect, it } from "vitest";

import type { Quiz } from "@/lib/contracts/content";
import { gradeQuiz, quizView } from "./quiz";
import { parseCues } from "./transcript";

describe("parseCues", () => {
  it("reads stamped lines", () => {
    expect(parseCues("0:00 Intro\n[1:02:03] - End\nmore")).toEqual([
      { seconds: 0, text: "Intro" },
      { seconds: 3723, text: "End more" },
    ]);
  });

  it("reads a subtitle file", () => {
    const vtt = "WEBVTT\n\n1\n00:00:05.000 --> 00:00:07.000\n<v Ana>Hello\n\n2\n00:01:00,500 --> 00:01:02,000\nBye";
    expect(parseCues(vtt)).toEqual([
      { seconds: 5, text: "Hello" },
      { seconds: 60, text: "Bye" },
    ]);
  });
});

describe("demo quiz", () => {
  const quiz: Quiz = {
    shuffle: true,
    questions: [{ prompt: "q", multiple: false, options: [
      { text: "a", correct: true, explanation: "why" },
      { text: "b", correct: false, explanation: "" },
    ] }],
  };

  it("keeps answers out of the view and out of a failed result", () => {
    expect(JSON.stringify(quizView(quiz))).not.toContain("why");
    expect(JSON.stringify(gradeQuiz(quiz, [[1]]))).not.toContain("why");
    expect(gradeQuiz(quiz, [[0]]).passed).toBe(true);
  });
});
