import type { Interview } from "@/lib/contracts/practice";

export const MOCK_INTERVIEWS: Interview[] = [
  {
    id: "int-1",
    title: "Data Structures & Algorithms",
    description: "Live coding practice. Focus on problem-solving, code quality, and communication.",
    duration_minutes: 45,
    format: "Code editor",
    questions: [
      "Return the indices of the two numbers in an array that add up to a target.",
      "Check whether a string of brackets is correctly ordered and closed.",
    ],
    published: true,
  },
  {
    id: "int-2",
    title: "System Design",
    description: "Architecture discussion. Focus on scalability, trade-offs, and component design.",
    duration_minutes: 60,
    format: "Whiteboard",
    questions: ["Design a URL shortener.", "Design a rate limiter for a public API."],
    published: true,
  },
  {
    id: "int-3",
    title: "Behavioral & Leadership",
    description: "Past experience discussion. Focus on STAR method responses.",
    duration_minutes: 30,
    format: "Spoken",
    questions: ["Tell me about a disagreement in a team and how you handled it."],
    published: true,
  },
];
