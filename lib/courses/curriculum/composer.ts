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

interface BlueprintCacheEntry {
  snapshot: TopicBlueprint[];
  matchLens: number[];
  courseMatchLens: number[];
  byCourse: Map<string, Map<string, TopicBlueprint | null>>;
  totalEntries: number;
}

const MAX_CACHED_BLUEPRINTS = 64;
const MAX_CACHE_ENTRIES = 2048;
const blueprintLookupCache = new WeakMap<TopicBlueprint[], BlueprintCacheEntry>();

function isCacheValid(entry: BlueprintCacheEntry, blueprints: TopicBlueprint[]): boolean {
  const len = blueprints.length;
  if (entry.snapshot.length !== len) return false;
  for (let i = 0; i < len; i++) {
    const bp = blueprints[i];
    if (
      !bp ||
      bp !== entry.snapshot[i] ||
      bp.match.length !== entry.matchLens[i] ||
      (bp.courseMatch?.length ?? -1) !== entry.courseMatchLens[i]
    ) {
      return false;
    }
  }
  return true;
}

function createCacheEntry(blueprints: TopicBlueprint[]): BlueprintCacheEntry | undefined {
  const len = blueprints.length;
  const snapshot = new Array<TopicBlueprint>(len);
  const matchLens = new Array<number>(len);
  const courseMatchLens = new Array<number>(len);
  for (let i = 0; i < len; i++) {
    const bp = blueprints[i];
    if (!bp) return undefined;
    snapshot[i] = bp;
    matchLens[i] = bp.match.length;
    courseMatchLens[i] = bp.courseMatch?.length ?? -1;
  }
  return {
    snapshot,
    matchLens,
    courseMatchLens,
    byCourse: new Map(),
    totalEntries: 0,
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
  if (blueprints.length === 0) {
    return null;
  }

  const courseLower = courseTitle.toLowerCase();
  const lessonLower = lessonTitle.toLowerCase();

  let cacheEntry: BlueprintCacheEntry | undefined;
  let courseBucket: Map<string, TopicBlueprint | null> | undefined;

  if (Array.isArray(blueprints) && blueprints.length <= MAX_CACHED_BLUEPRINTS) {
    cacheEntry = blueprintLookupCache.get(blueprints);
    if (!cacheEntry || !isCacheValid(cacheEntry, blueprints)) {
      cacheEntry = createCacheEntry(blueprints);
      if (cacheEntry) {
        blueprintLookupCache.set(blueprints, cacheEntry);
      }
    }
    if (cacheEntry) {
      courseBucket = cacheEntry.byCourse.get(courseLower);
      if (courseBucket) {
        const cached = courseBucket.get(lessonLower);
        if (cached !== undefined) {
          return cached;
        }
      }
    }
  }

  let combined: string | undefined;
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
      } else if (
        courseLower.includes(kw) ||
        (kw.includes(" ") && (combined ??= `${courseLower} ${lessonLower}`).includes(kw))
      ) {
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

  const result = bestScore > 0 ? best : null;
  if (cacheEntry && cacheEntry.totalEntries < MAX_CACHE_ENTRIES) {
    if (!courseBucket) {
      courseBucket = new Map();
      cacheEntry.byCourse.set(courseLower, courseBucket);
    }
    courseBucket.set(lessonLower, result);
    cacheEntry.totalEntries += 1;
  }

  return result;
}
