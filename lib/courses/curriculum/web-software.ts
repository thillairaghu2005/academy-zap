import type { TopicBlueprint } from "./types";

export const WEB_SOFTWARE_BLUEPRINTS: TopicBlueprint[] = [
  /* ================================================================== */
  /* REACT & TYPESCRIPT DEEP DIVE                                       */
  /* ================================================================== */
  {
    match: ["types first", "shape of data", "discriminated union", "exhaustive", "state machine"],
    courseMatch: ["react", "typescript"],
    objectives: [
      "Replace uncoordinated boolean flags (`isLoading`, `isError`) with TypeScript discriminated unions.",
      "Enforce compile-time exhaustiveness checking using `never` assertions in switch statements.",
      "Model finite state machines for multi-step UI workflows without impossible states.",
    ],
    prerequisites: [
      "Working knowledge of TypeScript interfaces, union types, and React `useReducer`.",
    ],
    foundation: `Modeling async UI state with independent booleans (\`isLoading\`, \`isError\`, \`data\`) creates $2^3 = 8$ combinations, half of which are contradictory (e.g., \`isLoading: true\` AND \`isError: true\`).

A **discriminated union** pairs a literal tag (\`status\`) with only the properties valid in that state. Combined with an exhaustiveness helper (\`const _: never = state\`), the TypeScript compiler forces every consumer to handle every valid state.`,
    architecture: `\`\`\`text
idle ──(FETCH)──▶ loading ──(RESOLVE)──▶ success { data }
                     │
                  (REJECT)──▶ error { message }
\`\`\``,
    demo: {
      scenario: "Refactor a boolean-bag component state into an exhaustive discriminated union with `assertNever`.",
      environment: "TypeScript 5.x (strictNullChecks: true)",
      language: "typescript",
      code: `export type RemoteData<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; message: string };

function assertNever(value: never): never {
  throw new Error(\`Unhandled state: \${JSON.stringify(value)}\`);
}

export function renderStatus(state: RemoteData<string[]>): string {
  switch (state.status) {
    case "idle":
      return "Ready to search";
    case "loading":
      return "Loading courses...";
    case "success":
      return \`Loaded \${state.data.length} courses\`;
    case "error":
      return \`Error: \${state.message}\`;
    default:
      return assertNever(state);
  }
}`,
      expectedOutput: `tsc --noEmit: 0 errors
renderStatus({ status: "success", data: ["Net101", "CloudSec"] }) -> "Loaded 2 courses"`,
      explanation: `If a future engineer adds \`{ status: "refreshing"; data: T }\`, TypeScript immediately flags \`assertNever(state)\` at compile time until every switch branch is updated.`,
    },
    industryApplication: `Design-system and product engineering teams use discriminated unions for checkout flows, form submission states, and WebSocket connection lifecycles to eliminate "loading spinner stuck over error message" bugs.`,
    exercises: {
      beginner: "Add a `{ status: 'empty' }` variant to `RemoteData<T>` and observe the compiler error before updating `renderStatus`.",
      intermediate: "Write a `useReducer` state machine for a multi-step checkout wizard (`cart -> shipping -> confirming -> receipt | failed`).",
      advanced: "Model a form field state that tracks `dirty`, `validating`, and `serverError` without allowing simultaneous `validating` and `submitted` states.",
      challenge: "Implement a generic `matchRemoteData<T, R>(state, handlers)` helper that preserves narrow types in every callback.",
    },
    troubleshooting: [
      "**TypeScript fails to narrow inside `.map()`**: Destructure `state.status` after narrowing or store the narrowed variable in a `const` before entering closures.",
    ],
    bestPractice: {
      title: "Make Illegal States Unrepresentable",
      description:
        "Model mutually exclusive UI modes with tagged unions and `never` exhaustiveness checks instead of boolean flags.",
    },
    summary: `Discriminated unions and exhaustive ` + "`never`" + ` checks turn runtime UI state bugs into immediate compile-time errors.`,
    keyTakeaways: [
      "Avoid independent `isLoading`/`isError` booleans.",
      "Use a literal `status` discriminant on every async state variant.",
      "Enforce exhaustive branch handling with `assertNever`.",
    ],
  },
  {
    match: ["tanstack", "contracts", "optimistic", "render optimisation", "testing the data layer", "error boundaries", "suspense", "server & client", "next.js", "revalidatetag", "csrf", "csp"],
    objectives: [
      "Separate ephemeral client UI state from asynchronous server cache using TanStack Query or Next.js Server Components.",
      "Implement query key factories, stale-request cancellation (`AbortSignal`), and safe optimistic rollbacks.",
      "Validate untrusted API responses at runtime with Zod schemas before data enters UI components.",
      "Design accessible focus management, Error Boundaries, and strict Content Security Policy (CSP) headers.",
    ],
    prerequisites: [
      "Understanding of React hooks, async/await, and TypeScript generics.",
    ],
    foundation: `Frontend reliability breaks down at two boundaries:
1. **Network Boundary:** TypeScript types disappear at runtime. Parsing API payloads with **Zod** ensures backend schema drift fails loudly and safely instead of throwing \`Cannot read properties of undefined\` deep inside JSX.
2. **Server/Client Boundary:** Keep secrets, auth verification, and heavy queries on the server; pass minimal serializable props to Client Components, and use **Query Key Factories** for deterministic cache invalidation after mutations.`,
    architecture: `\`\`\`text
API / Server ──(JSON)──▶ Zod Schema.parse() ──▶ TanStack Query Cache ──▶ React UI
                                                    ▲
Mutation ──(onMutate snapshot)──▶ Optimistic Update ──(onError)──▶ Rollback Snapshot
\`\`\``,
    demo: {
      scenario: "Implement a typed TanStack Query key factory and Zod-validated fetch with `AbortSignal` cancellation.",
      environment: "React 19 + TanStack Query v5 + Zod",
      language: "typescript",
      code: `import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

const CourseSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  progressPct: z.number().min(0).max(100),
});

export const courseKeys = {
  all: ["courses"] as const,
  detail: (id: string) => [...courseKeys.all, "detail", id] as const,
};

export const courseDetailOptions = (courseId: string) =>
  queryOptions({
    queryKey: courseKeys.detail(courseId),
    queryFn: async ({ signal }) => {
      const res = await fetch(\`/api/backend/courses/\${courseId}\`, { signal });
      if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
      return CourseSummarySchema.parse(await res.json());
    },
  });`,
      expectedOutput: `Query key: ["courses", "detail", "soc-101"]
Runtime payload validated against CourseSummarySchema with automatic AbortSignal cancellation.`,
      explanation: `Passing \`signal\` cancels in-flight requests when a user navigates away rapidly, preventing stale responses from overwriting newer screen state.`,
    },
    industryApplication: `Production Next.js and React platforms pair Zod runtime contracts with TanStack Query invalidation and MSW contract tests so frontend teams verify loading, empty, error, and rollback states without a live database.`,
    exercises: {
      beginner: "Write a Zod schema for a paginated course search response with `hits`, `total`, and `page`.",
      intermediate: "Implement `onMutate`, `onError`, and `onSettled` on a bookmark toggle mutation to roll back optimistic state on HTTP 500.",
      advanced: "Wrap a route segment in a React Error Boundary with a retry button that resets query error boundaries cleanly.",
      challenge: "Audit a Next.js App Router page to ensure no server-only environment variables leak into `'use client'` bundles.",
    },
    troubleshooting: [
      "**Stale cache after mutation**: Ensure `queryClient.invalidateQueries({ queryKey: courseKeys.detail(id) })` matches the exact factory key prefix.",
      "**Hydration mismatch**: Never read `window`, `localStorage`, or `Date.now()` during initial SSR render; defer to `useEffect` or server props.",
    ],
    bestPractice: {
      title: "Validate at the Edge & Cancel In-Flight Requests",
      description:
        "Parse external JSON with Zod at the API boundary, forward `AbortSignal` to `fetch`, and centralize cache keys in a factory.",
    },
    summary: `Typed query factories, Zod boundary validation, request cancellation, and explicit server/client separation keep modern React and Next.js applications fast and resilient.`,
    keyTakeaways: [
      "Validate external API payloads at runtime with Zod.",
      "Pass `AbortSignal` to prevent stale out-of-order responses.",
      "Centralize TanStack Query keys in a factory for reliable invalidation.",
    ],
  },

  /* ================================================================== */
  /* DATA STRUCTURES & ALGORITHMS IN GO                                 */
  /* ================================================================== */
  {
    match: ["arrays", "slices", "linked structures", "hash maps", "binary trees", "heap", "tries", "bfs", "dfs", "topological", "dynamic programming"],
    courseMatch: ["algorithms in go", "go"],
    objectives: [
      "Analyze time and space complexity (Big-O) alongside Go slice backing-array allocation behavior.",
      "Implement trees, min/max heaps (`container/heap`), tries, and graph traversals (BFS/DFS/Kahn's) in idiomatic Go.",
      "Solve overlapping-subproblem optimization tasks using bottom-up dynamic programming.",
    ],
    prerequisites: [
      "Basic Go syntax: structs, slices, maps, pointers, and interfaces.",
    ],
    foundation: `In Go, a **slice** is a 3-word header \`(ptr, len, cap)\` pointing to a contiguous backing array. Appending past \`cap\` allocates a new backing array and copies elements—understanding this prevents subtle aliasing bugs and O(N) hidden copies.

Choosing the right structure turns quadratic bottlenecks into linear or logarithmic passes:
- **Hash Map (\`map[K]V\`):** O(1) average lookup; unordered iteration.
- **Min-Heap (\`container/heap\`):** O(log N) push/pop for priority queues, Dijkstra, and top-K streams.
- **Trie:** O(L) prefix lookup independent of dictionary size.
- **BFS / Topological Sort:** O(V + E) shortest unweighted paths and dependency scheduling.`,
    architecture: `\`\`\`text
Slice Header: [ ptr | len=3 | cap=4 ] ──▶ Backing Array: [ 10, 20, 30, _ ]
Heap (Array-backed Binary Tree): parent = (i-1)/2, left = 2i+1, right = 2i+2
\`\`\``,
    demo: {
      scenario: "Implement a BFS shortest-path solver on an unweighted adjacency-list graph in Go.",
      environment: "Go 1.22+ (stdlib)",
      language: "go",
      code: `package graph

// ShortestPathBFS returns the minimum edge count from start to target, or -1 if unreachable.
func ShortestPathBFS(adj [][]int, start, target int) int {
\tif start == target {
\t\treturn 0
\t}
\tvisited := make([]bool, len(adj))
\tvisited[start] = true
\ttype step struct{ node, dist int }
\tqueue := []step{{start, 0}}

\tfor head := 0; head < len(queue); head++ {
\t\tcur := queue[head]
\t\tfor _, next := range adj[cur.node] {
\t\t\tif next == target {
\t\t\t\treturn cur.dist + 1
\t\t\t}
\t\t\tif !visited[next] {
\t\t\t\tvisited[next] = true
\t\t\t\tqueue = append(queue, step{next, cur.dist + 1})
\t\t\t}
\t\t}
\t}
\treturn -1
}`,
      expectedOutput: `ShortestPathBFS(adj, 0, 4) -> 2  // O(V + E) time, O(V) space`,
      explanation: `Using an index cursor (\`head++\`) instead of \`queue = queue[1:]\` keeps dequeuing O(1) while marking \`visited\` upon enqueueing prevents duplicate queue entries.`,
    },
    industryApplication: `Build systems (Bazel, Go modules), package managers, and microservice dependency analyzers use topological sort for task scheduling, tries for HTTP radix routers, and min-heaps for timer wheels.`,
    exercises: {
      beginner: "Write a Go benchmark (`BenchmarkAppend`) comparing `make([]int, 0)` vs `make([]int, 0, 10000)`.",
      intermediate: "Implement a Trie with `Insert(word string)` and `StartsWith(prefix string) bool`.",
      advanced: "Implement Dijkstra's shortest path using Go's `container/heap` interface.",
      challenge: "Solve 0/1 Knapsack with a 1D rolling DP slice in O(W) space.",
    },
    troubleshooting: [
      "**Slice aliasing bug**: Slicing `b := a[:2]` shares `a`'s backing array; use full-slice expression `a[:2:2]` or `slices.Clone` when mutating.",
      "**Marking `visited` too late in BFS**: Always mark `visited[next] = true` when *enqueueing*, not when *dequeuing*, to avoid O(E) duplicate pushes.",
    ],
    bestPractice: {
      title: "Preallocate Capacities & Mark Visited on Enqueue",
      description:
        "Size slices and maps upfront with `make(..., cap)` on hot paths and mark BFS nodes visited before pushing to the queue.",
    },
    summary: `Mastering Go's memory model alongside heaps, tries, graph traversals, and dynamic programming prepares you for both production systems engineering and technical interviews.`,
    keyTakeaways: [
      "Go slices share backing arrays unless cloned or capacity-bounded (`a[:k:k]`).",
      "Mark BFS nodes visited when enqueueing to keep runtime strictly O(V + E).",
      "Use `container/heap` for O(log N) priority scheduling.",
    ],
  },

  /* ================================================================== */
  /* NODE.JS, PYTHON ENGINEERING, ARCHITECTURE, MOBILE, GAME SYSTEMS    */
  /* ================================================================== */
  {
    match: ["idempotency", "rate limiting", "dead-letter", "backpressure", "event loop", "opentelemetry", "dunder", "pydantic", "decorators", "asyncio", "hexagonal", "strangler fig", "outbox", "mobile", "60fps", "game loop", "ecs", "spatial hashing", "client-side prediction"],
    objectives: [
      "Apply clean module boundaries (Hexagonal ports/adapters, Outbox pattern) to isolate domain logic from transport.",
      "Handle concurrency, backpressure, retries, and idempotency keys safely without duplicating side effects.",
      "Profile runtime hot paths (Node.js event loop, Python generators/asyncio, 60fps mobile/ECS loops) for predictable latency.",
    ],
    prerequisites: [
      "Proficiency in at least one backend or systems language (TypeScript, Python, or Go).",
    ],
    foundation: `High-reliability software systems share three architectural invariants regardless of stack:
1. **Idempotent Mutations:** Clients retry on timeouts. Attaching an \`Idempotency-Key\` lets servers return the stored result instead of charging a card or creating duplicate rows twice.
2. **Backpressure & Bounded Queues:** Never buffer unbounded work in memory; stream data with generators/iterators or offload to durable queues with Dead-Letter Queues (DLQs) for poison messages.
3. **Hexagonal Boundaries:** Keep core business rules pure and testable, interacting with databases or brokers only through explicit port interfaces.`,
    architecture: `\`\`\`text
Client ──(Idempotency-Key)──▶ API Port ──▶ Domain Service ──▶ DB Transaction (Data + Outbox Row)
                                                                     │
                                              Worker Pool ◀──(Poll/Stream)──┘
                                                  │ (Max Retries Exceeded)
                                                  ▼
                                          Dead-Letter Queue (DLQ)
\`\`\``,
    demo: {
      scenario: "Implement a transactional outbox + idempotent handler pattern in TypeScript/Node.js.",
      environment: "Node.js 22+ / TypeScript",
      language: "typescript",
      code: `interface IdempotencyRecord {
  status: number;
  body: unknown;
}

const processedKeys = new Map<string, IdempotencyRecord>();

export async function processPaymentIdempotently(
  key: string,
  amountCents: number,
): Promise<IdempotencyRecord> {
  const existing = processedKeys.get(key);
  if (existing) {
    return existing; // Safe replay on client retry
  }
  if (amountCents <= 0) {
    return { status: 400, body: { error: "Amount must be positive" } };
  }
  const result = { status: 201, body: { chargedCents: amountCents, key } };
  processedKeys.set(key, result);
  return result;
}`,
      expectedOutput: `First call ("idem-991", 1499): { status: 201, body: { chargedCents: 1499, key: "idem-991" } }
Retry call ("idem-991", 1499): { status: 201, body: { chargedCents: 1499, key: "idem-991" } } // No double charge`,
      explanation: `In production, \`processedKeys\` lives in PostgreSQL or Redis inside the same atomic transaction as the state change so partial failures cannot occur.`,
    },
    industryApplication: `Payment gateways, mobile offline-sync engines, and real-time multiplayer servers all rely on idempotent command logs, deterministic state updates, and bounded retry queues.`,
    exercises: {
      beginner: "Explain why `SELECT` followed by `INSERT` without a unique constraint still fails under concurrent retries.",
      intermediate: "Refactor a synchronous file-export endpoint to enqueue a background job and return `202 Accepted` with a status URL.",
      advanced: "Design a Dead-Letter Queue replay workflow that fixes a poison payload without reprocessing already-succeeded messages.",
      challenge: "Write an Architecture Decision Record (ADR) proposing a Strangler Fig migration from a legacy monolith route to a modular service.",
    },
    troubleshooting: [
      "**Event-loop / main-thread starvation**: Offload CPU-heavy compression, crypto, or JSON parsing of huge payloads to worker threads.",
      "**Infinite retry storms**: Always combine exponential backoff + jitter with a strict max-attempt cap routing to a DLQ.",
    ],
    bestPractice: {
      title: "Isolate Domain Logic & Make Every Mutation Retry-Safe",
      description:
        "Separate pure domain invariants from I/O adapters, enforce idempotency keys on mutations, and route poison messages to a DLQ.",
    },
    summary: `Hexagonal boundaries, idempotent mutations, backpressure, and structured observability turn fragile prototypes into maintainable, high-concurrency production systems.`,
    keyTakeaways: [
      "Idempotency keys + unique constraints prevent duplicate side effects under retries.",
      "Always bound queues and route failing jobs to a Dead-Letter Queue.",
      "Keep domain logic independent of frameworks and transport protocols.",
    ],
  },
];
