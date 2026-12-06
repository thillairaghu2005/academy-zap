import type { LessonContentPayload, TopicBlueprint } from "./types";

/**
 * Composes a complete, structured technical lesson from a TopicBlueprint.
 * Preserves Zapsters Academy's instructional standard across all disciplines.
 */
export function composeLessonFromBlueprint(
  blueprint: TopicBlueprint,
  courseTitle: string,
  category: string,
  lessonTitle: string,
): LessonContentPayload {
  const objectivesMd = blueprint.objectives.map((o) => `- ${o}`).join("\n");
  const prereqMd = blueprint.prerequisites.map((p) => `- ${p}`).join("\n");
  const troubleMd = blueprint.troubleshooting.map((t) => `- ${t}`).join("\n");

  const body = `## ${lessonTitle}
*Course: ${courseTitle} · Track: ${category}*

### Learning Objectives

After completing this lesson, you will be able to:

${objectivesMd}

---

### Prerequisite Knowledge

Before starting this lesson, ensure you are comfortable with:

${prereqMd}

---

### Conceptual Foundation

${blueprint.foundation}

---

### Internal Working & Technical Architecture

${blueprint.architecture}

---

### Practical Demonstration

**Scenario:** ${blueprint.demo.scenario}  
**Environment:** \`${blueprint.demo.environment}\`

\`\`\`${blueprint.demo.language}
${blueprint.demo.code}
\`\`\`

**Expected Output:**

\`\`\`text
${blueprint.demo.expectedOutput}
\`\`\`

**How to Interpret & Verify:**

${blueprint.demo.explanation}

---

### Real-World Industry Application

${blueprint.industryApplication}

---

### Hands-on Exercises

1. **Beginner (Understand & Execute):** ${blueprint.exercises.beginner}
2. **Intermediate (Apply & Modify):** ${blueprint.exercises.intermediate}
3. **Advanced (Analyze & Solve):** ${blueprint.exercises.advanced}
4. **Industry Challenge:** ${blueprint.exercises.challenge}

---

### Common Mistakes & Troubleshooting

${troubleMd}

---

### Lesson Summary

${blueprint.summary}

> **Next Step:** Complete the hands-on exercises above, then proceed to the **Module Knowledge Check** to validate your understanding with scenario-based questions.`;

  return {
    body,
    bestPractice: blueprint.bestPractice,
    keyTakeaways: blueprint.keyTakeaways,
  };
}

/**
 * Matches a lesson against an ordered list of TopicBlueprints.
 * Scores matches by specificity (courseMatch + number of keyword hits).
 */
export function findBestBlueprint(
  blueprints: TopicBlueprint[],
  courseTitle: string,
  lessonTitle: string,
): TopicBlueprint | null {
  const courseLower = courseTitle.toLowerCase();
  const lessonLower = lessonTitle.toLowerCase();
  const combined = `${courseLower} ${lessonLower}`;

  let best: TopicBlueprint | null = null;
  let bestScore = 0;

  for (const bp of blueprints) {
    if (bp.courseMatch && !bp.courseMatch.some((c) => courseLower.includes(c))) {
      continue;
    }

    let score = 0;
    for (const kw of bp.match) {
      if (lessonLower.includes(kw)) {
        score += 3;
      } else if (combined.includes(kw)) {
        score += 1;
      }
    }

    if (bp.courseMatch && score > 0) {
      score += 2;
    }

    if (score > bestScore) {
      bestScore = score;
      best = bp;
    }
  }

  return bestScore > 0 ? best : null;
}
