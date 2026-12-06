export interface LessonContentPayload {
  body: string;
  bestPractice: {
    title: string;
    description: string;
  };
  keyTakeaways: string[];
}

export interface TopicBlueprint {
  /** Keywords (lowercased) matched against lessonTitle + courseTitle */
  match: string[];
  /** Optional course title substring filter to disambiguate common lesson titles */
  courseMatch?: string[];
  /** Measurable learning objectives (4-8 items) */
  objectives: string[];
  /** Prerequisite knowledge required before starting */
  prerequisites: string[];
  /** Deep conceptual foundation explaining what, why, and internal principles */
  foundation: string;
  /** Internal working, architecture, data/execution flow, or ASCII diagram */
  architecture: string;
  /** Practical demonstration with scenario, commands/code, expected output, and interpretation */
  demo: {
    scenario: string;
    environment: string;
    language: string;
    code: string;
    expectedOutput: string;
    explanation: string;
  };
  /** Real-world industry application scenario */
  industryApplication: string;
  /** Multi-tier hands-on exercises */
  exercises: {
    beginner: string;
    intermediate: string;
    advanced: string;
    challenge: string;
  };
  /** Common mistakes and troubleshooting steps */
  troubleshooting: string[];
  /** Professional best practice callout */
  bestPractice: {
    title: string;
    description: string;
  };
  /** Concise technical summary & key takeaways */
  summary: string;
  keyTakeaways: string[];
}
