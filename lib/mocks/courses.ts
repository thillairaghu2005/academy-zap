import type {
  Course,
  CourseInstructor,
  CourseLesson,
  CourseSection,
  CourseSummary,
} from "@/lib/contracts/content";
import { hueForId } from "@/lib/visual";
import { getLessonContent } from "@/lib/courses/lesson-content";

/**
 * Content Engine fixtures.
 *
 * Exercises every UI state the F1 surfaces need:
 *  - an enrolled course with partial progress (resume position)
 *  - free + paid courses (entitlement CTA difference)
 *  - a course with zero reviews (reviews placeholder state)
 *  - a `draft` course, excluded from the public catalog but reachable by
 *    id — demonstrates the §4.4 draft/published distinction
 *  - search "zzzz"  → empty catalog state
 *  - search "boom"  → catalog error state
 *  - course id "missing-course" → detail 404/error state
 *  - the LAST lesson of course 1 has an expired signed manifest → player
 *    error state
 */

// Reviewer who authored the seeded in-review course (Meera Patel).
export const MOCK_REVIEWER_MEERA_ID = "2a4c6e8f-0b1d-4c3e-8f5a-9b7c1d3e5f7a";
// Threat Hunting with Sigma — seeded IN REVIEW (Task 2: all three statuses).
export const MOCK_IN_REVIEW_COURSE_ID = "2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f";

/* ------------------------------------------------------------------ */
/*  Marketplace catalog extension                                      */
/*                                                                     */
/*  The marketplace surface needs a deep catalog (30+ courses across   */
/*  every category). Each entry below is expanded into a full `Course` */
/*  with a generated syllabus so detail pages, search, admin and the   */
/*  player all resolve exactly like the hand-written fixtures above.   */
/* ------------------------------------------------------------------ */

interface MarketplaceCourseSpec {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: Course["level"];
  hours: number;
  price_cents: number;
  rating: number;
  review_count: number;
  enrolled_count: number;
  created_at: string;
  format: NonNullable<Course["format"]>;
  career_track: NonNullable<Course["career_track"]>;
  instructor_id: string;
  sections: [sectionTitle: string, lessonTitles: string[]][];
}

const MARKETPLACE_INSTRUCTORS: Record<string, CourseInstructor> = {
  ravi: { id: "7f3b2c4d-1a9e-4f6b-8c0d-5e2a9f3b7c81", display_name: "Ravi Kapoor", title: "Red Team Lead" },
  priya: { id: "9f3b2c4d-1a9e-4f6b-8c0d-5e2a9f3b7c81", display_name: "Priya Nair", title: "Senior Detection Engineer" },
  meera: { id: MOCK_REVIEWER_MEERA_ID, display_name: "Meera Patel", title: "Detection Engineer" },
  sana: { id: "5f1a9e3b-2c4d-4f6b-8c0d-7e2a9f3b1c81", display_name: "Sana Iyer", title: "Staff Frontend Engineer" },
  arjun: { id: "3d7e1f5b-9c2a-4d8e-b6f0-a1c3e5d7f9b1", display_name: "Arjun Mehta", title: "Principal Cloud Architect" },
  vikram: { id: "4e8f2a6c-0d3b-4e9f-a7c1-b2d4f6a8c0e2", display_name: "Vikram Shah", title: "ML Engineer" },
  divya: { id: "5c9d3b7e-1e4c-4f0a-b8d2-c3e5a7d9f1f3", display_name: "Divya Rao", title: "Staff Full-Stack Engineer" },
  kabir: { id: "6d0e4c8f-2f5d-4a1b-9e3d-d4f6b8e0a2a4", display_name: "Kabir Anand", title: "Systems Engineer" },
};

/** Deterministic lesson duration from the lesson id (mock stand-in for authored media). */
function lessonSeconds(id: string, index: number): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 33 + id.charCodeAt(i)) >>> 0;
  return 300 + (hash % 420) + index * 12;
}

function marketplaceCourseFromSpec(spec: MarketplaceCourseSpec): Course {
  const syllabus: CourseSection[] = spec.sections.map(([title, lessons], sectionIndex) => {
    const sectionLessons: CourseLesson[] = lessons.map((lessonTitle, lessonIndex) => {
      const id = `${spec.id}-l${sectionIndex + 1}${lessonIndex + 1}`;
      const isArticle =
        lessonTitle.toLowerCase().startsWith("lab:") ||
        (lessonIndex === lessons.length - 1 && sectionIndex === spec.sections.length - 1);
      return {
        id,
        title: lessonTitle,
        kind: isArticle ? ("article" as const) : ("video" as const),
        duration_seconds: lessonSeconds(id, lessonIndex),
        position: lessonIndex + 1,
        isPreview: sectionIndex === 0 && lessonIndex === 0,
        preview_body: getLessonContent(spec.title, spec.category, lessonTitle, id).body,
      };
    });

    sectionLessons.push({
      id: `${spec.id}-sec-${sectionIndex + 1}-quiz`,
      title: `Quiz: ${title} (10 Questions)`,
      kind: "article" as const,
      duration_seconds: 600,
      position: sectionLessons.length + 1,
      isPreview: true,
      preview_body: null,
    });

    return {
      id: `${spec.id}-sec-${sectionIndex + 1}`,
      title,
      position: sectionIndex + 1,
      lessons: sectionLessons,
    };
  });
  return {
    id: spec.id,
    title: spec.title,
    subtitle: spec.subtitle,
    description: spec.description,
    category: spec.category,
    level: spec.level,
    language: "English",
    status: "published",
    instructor: MARKETPLACE_INSTRUCTORS[spec.instructor_id] ?? MARKETPLACE_INSTRUCTORS.ravi!,
    rating: spec.rating,
    review_count: spec.review_count,
    price_cents: spec.price_cents,
    enrolled_count: spec.enrolled_count,
    estimated_hours: spec.hours,
    created_at: spec.created_at,
    updated_at: spec.created_at,
    format: spec.format,
    career_track: spec.career_track,
    is_project_based: spec.format === "project" || spec.format === "lab",
    certificate_included: true,
    syllabus: [...syllabus, sFinal(spec.id, spec.title, syllabus.length + 1)],
  };
}

const MARKETPLACE_COURSE_SPECS: MarketplaceCourseSpec[] = [
  {
    id: "soc-analyst-fundamentals",
    title: "Security Operations & Alert Triage",
    subtitle: "Run tier-one SOC investigations, correlate SIEM telemetry, and escalate real incidents.",
    description:
      "Master the end-to-end security operations workflow from initial alert triage and threat intelligence enrichment to writing crisp escalation handoffs for incident response teams.",
    category: "Cybersecurity",
    level: "beginner",
    hours: 7,
    price_cents: 0,
    rating: 4.8,
    review_count: 142,
    enrolled_count: 9840,
    created_at: "2026-02-14T09:00:00Z",
    format: "lab",
    career_track: "cyber_security",
    instructor_id: "priya",
    sections: [
      ["SOC Triage Lifecycle", ["Alert severity and false-positive filtering", "Enriching indicators with threat feeds", "Normalizing SIEM logs and event schemas", "Lab: Triage a multi-host alert queue"]],
      ["Endpoint & Network Correlation", ["Process tree analysis and parent-child anomalies", "Correlating DNS, proxy, and firewall logs", "Detecting credential dumping and lateral movement"]],
      ["Escalation & Containment", ["Timeline reconstruction from endpoint logs", "Host isolation and account containment playbooks", "Writing actionable incident handoffs"]],
    ],
  },
  {
    id: "aws-cloud-foundations",
    title: "Cloud Architecture & High-Availability Systems",
    subtitle: "Design resilient VPCs, least-privilege IAM boundaries, and multi-zone failover.",
    description:
      "Learn core cloud architecture from first principles: subnet segmentation, IAM role federation, envelope encryption, and fault-tolerant compute design.",
    category: "Cloud Computing",
    level: "beginner",
    hours: 8,
    price_cents: 0,
    rating: 4.9,
    review_count: 318,
    enrolled_count: 16200,
    created_at: "2026-01-25T09:00:00Z",
    format: "video",
    career_track: "cloud",
    instructor_id: "arjun",
    sections: [
      ["Network & Identity Core", ["VPC CIDR planning and subnet isolation", "Route tables, NAT gateways, and security groups", "Least-privilege IAM roles and policy boundaries", "Lab: Harden a multi-tier cloud perimeter"]],
      ["Compute & Storage Resilience", ["Auto-scaling groups and health-check tuning", "S3 durability, lifecycle policies, and KMS encryption", "Cross-region replication and disaster recovery"]],
      ["Resilience & Observability", ["Multi-AZ database failover patterns", "Distributed tracing and structured cloud logs", "Cost controls, budgets, and telemetry alarms"]],
    ],
  },
  {
    id: "docker-and-kubernetes",
    title: "Container Orchestration with Docker & Kubernetes",
    subtitle: "Build lean container images, manage cluster scheduling, and debug failing pods.",
    description:
      "A practical engineering course covering multi-stage container builds, Kubernetes Deployments, Services, Ingress, ConfigMaps, and production pod troubleshooting.",
    category: "DevOps & Infrastructure",
    level: "intermediate",
    hours: 11,
    price_cents: 149900,
    rating: 4.9,
    review_count: 412,
    enrolled_count: 14890,
    created_at: "2026-02-02T09:00:00Z",
    format: "lab",
    career_track: "cloud",
    instructor_id: "arjun",
    sections: [
      ["Container Craft", ["Multi-stage builds and layer caching", "Distroless base images and SBOM generation", "Rootless containers and image scanning"]],
      ["Kubernetes Workload Operations", ["Deployments, services, and readiness probes", "ConfigMaps, Secrets, and resource quotas", "Ingress routing and TLS termination", "Lab: Diagnose CrashLoopBackOff and DNS failures"]],
      ["Scaling & Cluster Reliability", ["Horizontal Pod Autoscaler and pod disruption budgets", "NetworkPolicies for namespace isolation", "Rolling updates and safe cluster upgrades"]],
    ],
  },
  {
    id: "terraform-infrastructure-as-code",
    title: "Infrastructure as Code & Policy Automation",
    subtitle: "Manage remote state safely, compose reusable modules, and block drift in CI.",
    description:
      "Author deterministic infrastructure modules with Terraform, enforce remote state locking, detect configuration drift, and gate pull requests with policy checks.",
    category: "DevOps & Infrastructure",
    level: "intermediate",
    hours: 6,
    price_cents: 0,
    rating: 4.8,
    review_count: 164,
    enrolled_count: 7420,
    created_at: "2026-03-10T09:00:00Z",
    format: "project",
    career_track: "cloud",
    instructor_id: "arjun",
    sections: [
      ["State & Modules", ["Remote backends and state locking", "Composing versioned infrastructure modules", "Workspaces vs. directory-per-environment isolation"]],
      ["Lifecycle & Refactoring", ["Safe state moves with moved blocks", "Zero-downtime resource replacements with create_before_destroy", "Managing provider upgrades and dependency locks"]],
      ["Policy & Drift", ["Automated plan reviews and policy-as-code", "OPA/Rego guardrails in pull request pipelines", "Lab: Remediate out-of-band infrastructure drift"]],
    ],
  },
  {
    id: "cicd-engineering",
    title: "Continuous Delivery & Release Reliability",
    subtitle: "Ship faster with parallel test pipelines, canary rollouts, and automated rollbacks.",
    description:
      "Engineer fast, deterministic CI/CD workflows with artifact signing, progressive canary deployments, feature flags, and SLO-driven automatic rollbacks.",
    category: "DevOps & Infrastructure",
    level: "intermediate",
    hours: 5,
    price_cents: 0,
    rating: 4.7,
    review_count: 129,
    enrolled_count: 6810,
    created_at: "2026-03-22T09:00:00Z",
    format: "video",
    career_track: "cloud",
    instructor_id: "kabir",
    sections: [
      ["Pipeline Engineering", ["Deterministic builds and cache keying", "Parallelizing unit and contract test suites", "Ephemeral preview environments per pull request"]],
      ["Supply Chain & Artifact Security", ["SLSA provenance and container artifact signing", "Secret scanning and OIDC short-lived credentials", "Dependency pinning and vulnerability gates"]],
      ["Progressive Delivery", ["Canary rollouts and error-budget gates", "Feature flags for decoupled releases", "Automated rollback triggers"]],
    ],
  },
  {
    id: "full-stack-nextjs",
    title: "Full-Stack Systems with Next.js App Router",
    subtitle: "Architect server/client boundaries, session auth, caching, and production deploys.",
    description:
      "Build full-stack web applications using React Server Components, typed route handlers, HttpOnly session authentication, and explicit revalidation strategies.",
    category: "Web Development",
    level: "intermediate",
    hours: 12,
    price_cents: 179900,
    rating: 4.9,
    review_count: 286,
    enrolled_count: 11200,
    created_at: "2026-02-18T09:00:00Z",
    format: "project",
    career_track: "web_development",
    instructor_id: "sana",
    sections: [
      ["Server & Client Boundaries", ["Streaming RSC payloads and data fetching", "Typed route handlers and validation", "Server Actions vs. REST endpoints"]],
      ["Data Caching & Performance", ["Request memoization, Data Cache, and revalidateTag", "Optimistic UI updates with rollback safety", "Bundle splitting and dynamic imports"]],
      ["Auth & Production Delivery", ["Session cookies and CSRF defense", "Role-based route protection and middleware", "Content Security Policy and security headers", "Lab: Audit caching and revalidation headers"]],
    ],
  },
  {
    id: "nodejs-backend-engineering",
    title: "High-Concurrency Node.js APIs",
    subtitle: "Design idempotent APIs, background job workers, and structured observability.",
    description:
      "Learn how to build production Node.js services that handle retries safely, offload slow work to queues, and emit structured logs and latency metrics.",
    category: "Web Development",
    level: "intermediate",
    hours: 8,
    price_cents: 0,
    rating: 4.7,
    review_count: 152,
    enrolled_count: 8930,
    created_at: "2026-03-04T09:00:00Z",
    format: "video",
    career_track: "web_development",
    instructor_id: "divya",
    sections: [
      ["Resilient API Design", ["Idempotency keys and schema validation", "Rate limiting and graceful shutdown", "Connection pooling and query timeouts"]],
      ["Concurrency & Backpressure", ["Event loop diagnostics and worker threads", "Streaming large payloads without memory spikes", "Circuit breakers for downstream dependencies"]],
      ["Workers & Telemetry", ["Retry queues with dead-letter handling", "Structured logging and request tracing", "OpenTelemetry spans and health endpoints"]],
    ],
  },
  {
    id: "python-programming-masterclass",
    title: "Production Python Engineering",
    subtitle: "Master Python's data model, typing, generators, decorators, and test packaging.",
    description:
      "Go beyond basic scripts to write maintainable, statically typed Python services with clean package boundaries, memory-efficient generators, and pytest suites.",
    category: "Software Development",
    level: "intermediate",
    hours: 10,
    price_cents: 0,
    rating: 4.9,
    review_count: 344,
    enrolled_count: 15400,
    created_at: "2026-01-30T09:00:00Z",
    format: "video",
    career_track: "interview_prep",
    instructor_id: "vikram",
    sections: [
      ["Python Data Model & Typing", ["Dunder protocols and dataclasses", "Static typing with mypy and Protocols", "Pydantic v2 models at system boundaries"]],
      ["Idiomatic Patterns", ["Decorators, context managers, and generators", "Asyncio task groups and structured concurrency", "Memory profiling and iterator pipelines"]],
      ["Packaging & Testing", ["pyproject.toml, wheels, and lockfiles", "Parametrized pytest fixtures and mocking", "Packaging and deterministic testing"]],
    ],
  },
  {
    id: "clean-code-software-architecture",
    title: "Modular Software Architecture & Domain Modeling",
    subtitle: "Draw crisp module boundaries, manage coupling, and refactor legacy systems safely.",
    description:
      "Apply domain modeling, dependency inversion, and modular monolith boundaries to keep large engineering codebases evolvable over years.",
    category: "Software Development",
    level: "advanced",
    hours: 7,
    price_cents: 129900,
    rating: 4.8,
    review_count: 175,
    enrolled_count: 6150,
    created_at: "2026-04-02T09:00:00Z",
    format: "project",
    career_track: "interview_prep",
    instructor_id: "divya",
    sections: [
      ["Boundaries & Coupling", ["Identifying accidental coupling early", "Hexagonal ports and adapters", "Aggregate roots and domain invariants"]],
      ["Modularity at Scale", ["Modular monolith package enforcement", "Event-driven integration and outbox patterns", "API versioning and backward compatibility"]],
      ["Evolutionary Refactoring", ["Strangler fig migrations without downtime", "Characterization tests for legacy code", "Architecture decision records"]],
    ],
  },
  {
    id: "machine-learning-foundations",
    title: "Machine Learning Engineering Foundations",
    subtitle: "Train linear models and ensembles, prevent leakage, and validate honestly.",
    description:
      "Build a rigorous mathematical and engineering foundation in supervised learning: feature pipelines, cross-validation splits, regularization, and metric selection.",
    category: "AI & ML",
    level: "beginner",
    hours: 9,
    price_cents: 0,
    rating: 4.8,
    review_count: 230,
    enrolled_count: 12900,
    created_at: "2026-02-26T09:00:00Z",
    format: "video",
    career_track: "ai_ml",
    instructor_id: "vikram",
    sections: [
      ["Supervised Learning Core", ["Bias-variance trade-off and regularization", "Linear and logistic regression diagnostics", "Gradient boosting and decision trees"]],
      ["Feature Engineering & Splits", ["Encoding categoricals and scaling numeric features", "Time-aware and grouped cross-validation", "Hyperparameter search without overfitting"]],
      ["Validation & Evaluation", ["Preventing target leakage in pipelines", "Precision-recall vs. ROC-AUC on imbalanced data", "Lab: Benchmark classification metrics"]],
    ],
  },
  {
    id: "deep-learning-pytorch",
    title: "Deep Learning Systems with PyTorch",
    subtitle: "Write custom training loops, fine-tune transformers, and debug convergence.",
    description:
      "Master autograd, tensor memory layouts, custom Dataset pipelines, mixed-precision training, and serving trained PyTorch models behind low-latency APIs.",
    category: "AI & ML",
    level: "advanced",
    hours: 13,
    price_cents: 189900,
    rating: 4.9,
    review_count: 198,
    enrolled_count: 8420,
    created_at: "2026-03-14T09:00:00Z",
    format: "project",
    career_track: "ai_ml",
    instructor_id: "vikram",
    sections: [
      ["Autograd & Architectures", ["Tensors, broadcasting, and autograd graphs", "Custom training loops and gradient clipping", "Attention blocks and transformer fine-tuning"]],
      ["Training Efficiency", ["Mixed-precision AMP and gradient accumulation", "DataLoader workers and pinned memory", "Distributed DataParallel fundamentals"]],
      ["Serving & Profiling", ["Quantization and batch inference serving", "TorchScript, ONNX export, and latency profiling", "Lab: Diagnose vanishing gradients"]],
    ],
  },
  {
    id: "generative-ai-engineering",
    title: "Production Generative AI & RAG Pipelines",
    subtitle: "Engineer structured prompts, retrieval-augmented search, evals, and guardrails.",
    description:
      "Build reliable LLM applications backed by hybrid vector retrieval, deterministic evaluation harnesses, and prompt-injection defenses.",
    category: "AI & ML",
    level: "intermediate",
    hours: 8,
    price_cents: 159900,
    rating: 4.9,
    review_count: 264,
    enrolled_count: 13650,
    created_at: "2026-04-12T09:00:00Z",
    format: "lab",
    career_track: "ai_ml",
    instructor_id: "vikram",
    sections: [
      ["Retrieval & Context Engineering", ["Chunking, embeddings, and hybrid re-ranking", "Metadata filtering and vector index tuning", "Structured JSON outputs and tool calling"]],
      ["Agentic Workflows & Reliability", ["Deterministic tool execution and retries", "Semantic caching and token budget control", "Streaming responses and citation grounding"]],
      ["Evaluations & Safety", ["Automated regression evals for LLM pipelines", "Measuring faithfulness and retrieval recall", "Lab: Harden a RAG endpoint against prompt injection"]],
    ],
  },
  {
    id: "data-engineering-pipelines",
    title: "Distributed Data Pipelines & Analytics Engineering",
    subtitle: "Model warehouse schemas, orchestrate idempotent ETL jobs, and enforce data contracts.",
    description:
      "Design reliable batch and streaming data pipelines with columnar storage, dimensional modeling, automated data quality checks, and SLA monitoring.",
    category: "Data Science & Analytics",
    level: "intermediate",
    hours: 10,
    price_cents: 0,
    rating: 4.8,
    review_count: 141,
    enrolled_count: 6840,
    created_at: "2026-04-18T09:00:00Z",
    format: "project",
    career_track: "data_science",
    instructor_id: "kabir",
    sections: [
      ["Data Modeling & Storage", ["Star schemas, partitioning, and Parquet layouts", "Slowly changing dimensions and event tables", "Incremental backfills and idempotency"]],
      ["Distributed Processing", ["Partition pruning and shuffle optimization", "Watermarks and late-arriving streaming data", "Compaction and small-file remediation"]],
      ["Quality & Orchestration", ["Schema contracts and anomaly assertions", "DAG lineage, SLA alerts, and incident replay", "Lab: Debug a skewed distributed join"]],
    ],
  },
  {
    id: "cross-platform-mobile-engineering",
    title: "Cross-Platform Mobile Engineering",
    subtitle: "Build offline-capable mobile apps with native navigation, storage, and smooth 60fps UI.",
    description:
      "Architect production mobile applications with React Native, typed navigation stacks, encrypted local persistence, background sync, and release pipelines.",
    category: "Mobile Development",
    level: "intermediate",
    hours: 9,
    price_cents: 0,
    rating: 4.7,
    review_count: 98,
    enrolled_count: 4520,
    created_at: "2026-05-01T09:00:00Z",
    format: "project",
    career_track: "web_development",
    instructor_id: "sana",
    sections: [
      ["Mobile Architecture & Navigation", ["Native stack transitions and deep linking", "Offline storage and optimistic sync", "Biometric auth and secure keychain storage"]],
      ["Rendering & Gestures", ["60fps list virtualization and image caching", "Native-thread gesture animations", "Accessible touch targets and screen-reader labels"]],
      ["Performance & Release", ["Eliminating JS bridge bottlenecks", "Crash reporting and startup time profiling", "Automated store builds and OTA checks"]],
    ],
  },
  {
    id: "realtime-game-systems",
    title: "Real-Time Simulation & Game Engine Architecture",
    subtitle: "Implement deterministic game loops, entity-component systems, and spatial collision grids.",
    description:
      "Explore the systems engineering behind interactive simulations: fixed-timestep physics loops, cache-friendly ECS memory layouts, and networked state interpolation.",
    category: "Game Development",
    level: "intermediate",
    hours: 11,
    price_cents: 0,
    rating: 4.8,
    review_count: 84,
    enrolled_count: 3790,
    created_at: "2026-05-10T09:00:00Z",
    format: "project",
    career_track: "game_dev",
    instructor_id: "kabir",
    sections: [
      ["Simulation Loops & ECS", ["Fixed timesteps and frame-rate independence", "Data-oriented Entity Component Systems", "Memory arenas and cache-friendly component arrays"]],
      ["Rendering & Scene Systems", ["Transform hierarchies and camera frustum culling", "Asset streaming and deterministic RNG seeds", "Audio mixing and frame-budget profiling"]],
      ["Physics & Networking", ["Spatial hashing for broad-phase collision", "Snapshot interpolation and lag compensation", "Client-side prediction and reconciliation"]],
    ],
  },
  {
    id: "embedded-iot-telemetry",
    title: "Embedded Systems & Edge IoT Telemetry",
    subtitle: "Connect constrained devices over MQTT, secure firmware updates, and process edge streams.",
    description:
      "Build reliable edge-to-cloud IoT architectures covering MQTT broker security, X.509 device provisioning, power-aware telemetry batching, and OTA verification.",
    category: "Internet of Things",
    level: "intermediate",
    hours: 7,
    price_cents: 0,
    rating: 4.7,
    review_count: 67,
    enrolled_count: 2940,
    created_at: "2026-05-18T09:00:00Z",
    format: "lab",
    career_track: "cloud",
    instructor_id: "kabir",
    sections: [
      ["Device Identity & Protocols", ["MQTT QoS tiers and TLS mutual auth", "Provisioning fleets with X.509 certificates", "Topic ACLs and device shadow state"]],
      ["Firmware & Power Budgets", ["Low-power sleep cycles and telemetry batching", "Watchdog timers and fault recovery", "Signed OTA firmware rollouts"]],
      ["Edge Resilience", ["Store-and-forward buffering on intermittent links", "Time-series ingestion and anomaly alerting", "Fleet telemetry dashboards and remote diagnostics"]],
    ],
  },
  {
    id: "applied-cryptography-web3",
    title: "Applied Zero-Knowledge & Verifiable Computation",
    subtitle: "Understand hash chains, Ed25519 signatures, Merkle proofs, and verifiable credentials.",
    description:
      "Study practical cryptographic primitives used in modern verifiable platforms: append-only hash ledgers, Ed25519 asymmetric verification, and zero-knowledge proof concepts.",
    category: "Emerging Technologies",
    level: "advanced",
    hours: 8,
    price_cents: 0,
    rating: 4.9,
    review_count: 91,
    enrolled_count: 3410,
    created_at: "2026-05-24T09:00:00Z",
    format: "video",
    career_track: "cyber_security",
    instructor_id: "meera",
    sections: [
      ["Integrity & Signatures", ["SHA-256 hash-chained audit logs", "Ed25519 key generation and verification", "Merkle inclusion proofs and log compaction"]],
      ["Cryptographic Protocols", ["Key rotation, revocation registries, and HSMs", "Envelope encryption and authenticated AEAD", "Replay protection and nonce management"]],
      ["Verifiable Credentials & ZK", ["Tamper-evident credential registries", "Zero-knowledge proof intuition and circuits", "Verifying selective-disclosure claims"]],
    ],
  },
];

const l = (
  id: string,
  title: string,
  duration_seconds: number,
  kind: "video" | "article" = "video",
) => ({ id, title, kind, duration_seconds, position: 0 });

const s = (id: string, title: string, lessons: ReturnType<typeof l>[]) => {
  const allLessons = [
    ...lessons,
    l(`${id}-quiz`, `Quiz: ${title} (10 Questions)`, 600, "article"),
  ];
  return {
    id,
    title,
    position: 0,
    lessons: allLessons.map((lesson, i) => {
      const isQuizOrAssessment =
        lesson.title.startsWith("Quiz:") || lesson.title.includes("Assessment");
      return {
        ...lesson,
        position: i + 1,
        isPreview: true,
        preview_body: isQuizOrAssessment
          ? null
          : getLessonContent("", "", lesson.title, lesson.id).body,
      };
    }),
  };
};

export const sFinal = (courseId: string, courseTitle: string, position: number) => ({
  id: `${courseId}-sec-final`,
  title: "Course Final Assessment",
  position,
  lessons: [
    {
      id: `${courseId}-final-assessment`,
      title: `Final Comprehensive Assessment: ${courseTitle} (10 Questions)`,
      kind: "article" as const,
      duration_seconds: 1200,
      position: 1,
      isPreview: true,
      preview_body: null,
    },
  ],
});

/**
 * Last published snapshot per course id (F7 Task 2 diff view).
 *
 * When a course is published, its editable fields are snapshotted here so a
 * later revision (in_review) can be diffed against what learners actually
 * have. Mock-only — the real CMS keeps versioned rows in the `courses`
 * table; this map is the stand-in for "last published version".
 */
export interface CoursePublishedSnapshot {
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: Course["level"];
  language: string;
  price_cents: number;
  estimated_hours: number;
}

const publishedSnapshots = new Map<string, CoursePublishedSnapshot>();

/** The editable fields of a course, as a snapshot row. */
export function snapshotOf(course: Course): CoursePublishedSnapshot {
  return {
    title: course.title,
    subtitle: course.subtitle,
    description: course.description,
    category: course.category,
    level: course.level,
    language: course.language,
    price_cents: course.price_cents,
    estimated_hours: course.estimated_hours,
  };
}

export function setPublishedSnapshot(
  courseId: string,
  snapshot: CoursePublishedSnapshot,
): void {
  publishedSnapshots.set(courseId, snapshot);
}

export function getPublishedSnapshot(
  courseId: string,
): CoursePublishedSnapshot | undefined {
  return publishedSnapshots.get(courseId);
}


export const MOCK_COURSES: Course[] = [
  {
    id: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    title: "Python for Security Analysts",
    subtitle: "Automate log triage, parse pcap dumps and script your first scans.",
    description:
      "A hands-on introduction to Python written for security analysts, not software engineers. You'll parse auth logs, decode packets, batch-process IoCs and build a small port scanner — every lesson ships with a realistic dataset to work against.",
    category: "Cybersecurity",
    level: "beginner",
    language: "English",
    status: "published",
    instructor: {
      id: "9f3b2c4d-1a9e-4f6b-8c0d-5e2a9f3b7c81",
      display_name: "Priya Nair",
      title: "Senior Detection Engineer",
    },
    rating: 4.8,
    review_count: 214,
    price_cents: 0,
    enrolled_count: 18340,
    estimated_hours: 9,
    created_at: "2026-01-12T09:00:00Z",
    updated_at: "2026-06-01T09:00:00Z",
    syllabus: [
      s("sec-1", "Getting Started", [
        l("a1b2c3d4-0001", "Why Python for security work", 342),
        l("a1b2c3d4-0002", "Environment setup (venv, linters)", 517),
        l("a1b2c3d4-0003", "Your first log parser", 448),
        l("a1b2c3d4-0011", "Structured JSON & syslog normalization", 495),
      ]),
      s("sec-2", "Log & Telemetry Analysis", [
        l("a1b2c3d4-0004", "Auth-log forensics with regex", 611),
        l("a1b2c3d4-0005", "Parsing CSV threat intel feeds", 498),
        l("a1b2c3d4-0006", "Anomaly thresholds without ML", 556),
        l("a1b2c3d4-0007", "Building a triage dashboard output", 640),
      ]),
      s("sec-3", "Automating Scans", [
        l("a1b2c3d4-0008", "A minimal TCP port scanner", 702),
        l("a1b2c3d4-0009", "Parsing Nmap XML at scale", 533),
        l("a1b2c3d4-0012", "Rate-limited HTTP banner grabbing", 584),
        l("a1b2c3d4-0010", "Course capstone: IoC enrichment bot", 815),
      ]),
    ],
  },
  {
    id: "b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e",
    title: "Offensive Web App Testing",
    subtitle: "Exploit real vulnerabilities in a lab app — OWASP top ten, hands-on.",
    description:
      "Work through the OWASP Top Ten against a deliberately vulnerable web app. Intercept traffic, chain SQLi to RCE, and write your own exploit scripts as you go.",
    category: "Cybersecurity",
    level: "intermediate",
    language: "English",
    status: "published",
    instructor: {
      id: "7f3b2c4d-1a9e-4f6b-8c0d-5e2a9f3b7c81",
      display_name: "Ravi Kapoor",
      title: "Red Team Lead",
    },
    rating: 4.7,
    review_count: 168,
    price_cents: 149900,
    enrolled_count: 9210,
    estimated_hours: 14,
    created_at: "2026-02-20T09:00:00Z",
    updated_at: "2026-07-02T09:00:00Z",
    syllabus: [
      s("sec-1", "Setup & Recon", [
        l("b2c3d4e5-0001", "Lab topology & legal scope", 388),
        l("b2c3d4e5-0002", "Passive recon with OSINT", 472),
        l("b2c3d4e5-0003", "Active recon tooling", 534),
      ]),
      s("sec-2", "OWASP Top Ten", [
        l("b2c3d4e5-0004", "SQL injection fundamentals", 662),
        l("b2c3d4e5-0005", "XSS to session theft", 588),
        l("b2c3d4e5-0006", "IDOR & broken access control", 521),
        l("b2c3d4e5-0009", "SSRF, CSRF & request smuggling", 610),
      ]),
      s("sec-3", "Exploitation & Reporting", [
        l("b2c3d4e5-0007", "Chaining bugs for RCE", 743),
        l("b2c3d4e5-0010", "JWT & OAuth2 authentication bypasses", 594),
        l("b2c3d4e5-0008", "Writing the pentest report", 410, "article"),
      ]),
    ],
  },
  {
    id: "c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f",
    title: "React & TypeScript Deep Dive",
    subtitle: "From hooks to advanced generics — the patterns production apps use.",
    description:
      "A rigorous tour of React 19 and TypeScript: state modelling with discriminated unions, render optimisation, data-layer abstraction, and the testing patterns that keep large frontends safe.",
    category: "Web Development",
    level: "advanced",
    language: "English",
    status: "published",
    instructor: {
      id: "5f1a9e3b-2c4d-4f6b-8c0d-7e2a9f3b1c81",
      display_name: "Sana Iyer",
      title: "Staff Frontend Engineer",
    },
    rating: 4.9,
    review_count: 97,
    price_cents: 99900,
    enrolled_count: 7420,
    estimated_hours: 11,
    created_at: "2026-03-05T09:00:00Z",
    updated_at: "2026-06-20T09:00:00Z",
    syllabus: [
      s("sec-1", "Modelling State", [
        l("c3d4e5f6-0001", "Types first: the shape of data", 512),
        l("c3d4e5f6-0002", "Discriminated unions in practice", 601),
        l("c3d4e5f6-0007", "Exhaustive reducers and state machines", 548),
      ]),
      s("sec-2", "Data Layers", [
        l("c3d4e5f6-0003", "Contracts, mocks and the real API", 578),
        l("c3d4e5f6-0004", "Server state with TanStack Query", 644),
        l("c3d4e5f6-0008", "Optimistic mutations and race-condition cancellation", 612),
      ]),
      s("sec-3", "Rendering & Testing", [
        l("c3d4e5f6-0005", "Render optimisation without memo-spam", 590),
        l("c3d4e5f6-0006", "Testing the data layer, not the DOM", 466),
        l("c3d4e5f6-0009", "Error boundaries, suspense, and accessible focus", 530),
      ]),
    ],
  },
  {
    id: "d4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a",
    title: "Linux Fundamentals for Hackers",
    subtitle: "Master the shell before you touch a target — files, pipes, and processes.",
    description:
      "The Linux skills every offensive and defensive security role assumes. Navigation, text processing pipelines, permissions, processes and the command patterns you'll use daily.",
    category: "Cybersecurity",
    level: "beginner",
    language: "English",
    status: "published",
    instructor: {
      id: "7f3b2c4d-1a9e-4f6b-8c0d-5e2a9f3b7c81",
      display_name: "Ravi Kapoor",
      title: "Red Team Lead",
    },
    rating: 4.6,
    review_count: 431,
    price_cents: 0,
    enrolled_count: 30120,
    estimated_hours: 8,
    created_at: "2026-01-05T09:00:00Z",
    updated_at: "2026-05-15T09:00:00Z",
    syllabus: [
      s("sec-1", "The Shell", [
        l("d4e5f6a7-0001", "Navigation & file system layout", 420),
        l("d4e5f6a7-0002", "Permissions and ownership", 505),
        l("d4e5f6a7-0007", "Shell redirection, streams, and exit codes", 468),
      ]),
      s("sec-2", "Text Power", [
        l("d4e5f6a7-0003", "grep, sed, awk pipelines", 634),
        l("d4e5f6a7-0004", "Working with log streams", 512),
        l("d4e5f6a7-0008", "jq and structured command output", 489),
      ]),
      s("sec-3", "Processes & Services", [
        l("d4e5f6a7-0005", "Processes, signals and jobs", 547),
        l("d4e5f6a7-0006", "Systemd services in practice", 431),
        l("d4e5f6a7-0009", "SSH hardening, sockets, and firewall basics", 564),
      ]),
    ],
  },
  {
    id: "e5f6a7b8-c9d0-4e1f-2a3b-4c5d6e7f8a9b",
    title: "Cloud Security Essentials",
    subtitle: "IAM, network controls and telemetry logging for enterprise cloud platforms.",
    description:
      "Design least-privilege IAM, build VPC/network segmentation, and wire centralized logging — the fundamentals that make cloud environments defensible.",
    category: "Cloud & DevOps",
    level: "intermediate",
    language: "English",
    status: "published",
    instructor: {
      id: "5f1a9e3b-2c4d-4f6b-8c0d-7e2a9f3b1c81",
      display_name: "Sana Iyer",
      title: "Staff Frontend Engineer",
    },
    rating: 4.5,
    review_count: 76,
    price_cents: 129900,
    enrolled_count: 4830,
    estimated_hours: 10,
    created_at: "2026-04-01T09:00:00Z",
    updated_at: "2026-07-10T09:00:00Z",
    syllabus: [
      s("sec-1", "Identity", [
        l("e5f6a7b8-0001", "IAM policies and roles", 603),
        l("e5f6a7b8-0002", "The identity boundary", 541),
        l("e5f6a7b8-0007", "Short-lived federation and OIDC trust", 522),
      ]),
      s("sec-2", "Network", [
        l("e5f6a7b8-0003", "VPC segmentation patterns", 588),
        l("e5f6a7b8-0004", "Ingress/egress control", 502),
        l("e5f6a7b8-0008", "Private endpoints and zero-trust gateways", 549),
      ]),
      s("sec-3", "Detection", [
        l("e5f6a7b8-0005", "Centralized logging architecture", 476),
        l("e5f6a7b8-0006", "Detecting drift and exfiltration", 559),
        l("e5f6a7b8-0009", "KMS key policies and envelope encryption", 514),
      ]),
    ],
  },
  {
    id: "f6a7b8c9-d0e1-4f2a-3b4c-5d6e7f8a9b0c",
    title: "Data Structures & Algorithms in Go",
    subtitle: "Interview-ready fundamentals with the Go standard library.",
    description:
      "Implement queues, heaps, tries and graph traversals in Go, with complexity analysis on every exercise and a competitive-leaderboard problem set.",
    category: "Programming",
    level: "advanced",
    language: "English",
    status: "published",
    instructor: {
      id: "9f3b2c4d-1a9e-4f6b-8c0d-5e2a9f3b7c81",
      display_name: "Priya Nair",
      title: "Senior Detection Engineer",
    },
    rating: 4.7,
    review_count: 143,
    price_cents: 89900,
    enrolled_count: 6110,
    estimated_hours: 12,
    created_at: "2026-02-14T09:00:00Z",
    updated_at: "2026-06-28T09:00:00Z",
    syllabus: [
      s("sec-1", "Foundations", [
        l("f6a7b8c9-0001", "Arrays, slices and complexity", 490),
        l("f6a7b8c9-0002", "Linked structures in Go", 566),
        l("f6a7b8c9-0007", "Hash maps, sets, and collision trade-offs", 518),
      ]),
      s("sec-2", "Trees & Heaps", [
        l("f6a7b8c9-0003", "Binary trees and traversal", 623),
        l("f6a7b8c9-0004", "Heap mechanics", 541),
        l("f6a7b8c9-0008", "Tries and prefix-search indexes", 574),
      ]),
      s("sec-3", "Graphs", [
        l("f6a7b8c9-0005", "BFS/DFS and shortest paths", 689),
        l("f6a7b8c9-0006", "Topological sort in practice", 470),
        l("f6a7b8c9-0009", "Dynamic programming and memoization in Go", 640),
      ]),
    ],
  },
  {
    id: "0a1b2c3d-4e5f-4a6b-7c8d-9e0f1a2b3c4d",
    title: "Networking Basics",
    subtitle: "IP, TCP and DNS — the layer cake every analyst must feel at home in.",
    description:
      "A beginner-friendly tour of the network stack with packet-level examples. Understand addressing, handshakes and DNS resolution well enough to read a packet capture.",
    category: "Cybersecurity",
    level: "beginner",
    language: "English",
    status: "published",
    instructor: {
      id: "7f3b2c4d-1a9e-4f6b-8c0d-5e2a9f3b7c81",
      display_name: "Ravi Kapoor",
      title: "Red Team Lead",
    },
    rating: 0,
    review_count: 0,
    price_cents: 0,
    enrolled_count: 1260,
    estimated_hours: 6,
    created_at: "2026-07-01T09:00:00Z",
    updated_at: "2026-07-01T09:00:00Z",
    syllabus: [
      s("sec-1", "The Layer Cake", [
        l("0a1b2c3d-0001", "Why the OSI model still matters", 398),
        l("0a1b2c3d-0002", "IPv4 addressing and subnets", 542),
        l("0a1b2c3d-0005", "ARP, switching, and VLAN boundaries", 484),
      ]),
      s("sec-2", "Transport & DNS", [
        l("0a1b2c3d-0003", "TCP handshake, three ways", 461),
        l("0a1b2c3d-0004", "DNS resolution end to end", 528),
        l("0a1b2c3d-0006", "TLS handshakes and certificate chains", 575),
      ]),
      s("sec-3", "Packet Analysis", [
        l("0a1b2c3d-0007", "Reading tcpdump and Wireshark filters", 590),
        l("0a1b2c3d-0008", "Diagnosing retransmissions and MTU drops", 512),
      ]),
    ],
  },
  {
    id: "1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e",
    title: "Zero Trust Architecture",
    subtitle: "Draft — designing a zero-trust network, lesson by lesson.",
    description:
      "A draft course on designing zero-trust architectures: identity-first access, micro-segmentation, and continuous verification. Not published yet — visible only via author preview.",
    category: "Cloud & DevOps",
    level: "advanced",
    language: "English",
    status: "draft",
    instructor: {
      id: "5f1a9e3b-2c4d-4f6b-8c0d-7e2a9f3b1c81",
      display_name: "Sana Iyer",
      title: "Staff Frontend Engineer",
    },
    rating: 0,
    review_count: 0,
    price_cents: 199900,
    enrolled_count: 0,
    estimated_hours: 7,
    created_at: "2026-07-20T09:00:00Z",
    updated_at: "2026-07-28T09:00:00Z",
    syllabus: [
      s("sec-1", "Principles", [
        l("1b2c3d4e-0001", "Why trust is the attack surface", 442),
        l("1b2c3d4e-0002", "Identity-first access", 389),
        l("1b2c3d4e-0005", "Device posture and workload attestation", 495),
      ]),
      s("sec-2", "Architecture", [
        l("1b2c3d4e-0003", "Micro-segmentation patterns", 510),
        l("1b2c3d4e-0004", "Continuous verification loops", 466),
        l("1b2c3d4e-0006", "mTLS service meshes and policy enforcement", 548),
      ]),
    ],
  },
  {
    id: MOCK_IN_REVIEW_COURSE_ID,
    title: "Threat Hunting with Sigma",
    subtitle: "Write detection rules that survive real-world noise.",
    description:
      "A practical course on building Sigma rules from telemetry: log sources, correlation across hosts, tuning false positives, and validating detections against live captures before they ever reach production.",
    category: "Cybersecurity",
    level: "intermediate",
    language: "English",
    status: "in_review",
    instructor: {
      id: MOCK_REVIEWER_MEERA_ID,
      display_name: "Meera Patel",
      title: "Detection Engineer",
    },
    rating: 0,
    review_count: 0,
    price_cents: 149900,
    enrolled_count: 0,
    estimated_hours: 9,
    created_at: "2026-07-18T09:00:00Z",
    updated_at: "2026-07-29T09:00:00Z",
    submitted_by: MOCK_REVIEWER_MEERA_ID,
    reviewed_by: null,
    syllabus: [
      s("sec-1", "Sigma Foundations", [
        l("2c3d4e5f-0001", "Detection-as-code with Sigma", 431),
        l("2c3d4e5f-0002", "Writing your first rule", 498),
        l("2c3d4e5f-0005", "Logsource taxonomy and field mappings", 518),
      ]),
      s("sec-2", "Validation & Tuning", [
        l("2c3d4e5f-0003", "Testing against capture files", 552),
        l("2c3d4e5f-0004", "False-positive triage", 489),
        l("2c3d4e5f-0006", "Correlation rules and SIEM pipeline deployment", 574),
      ]),
    ],
  },
];

// Seed the in-review course's LAST PUBLISHED version so the review diff has
// something to compare against (Task 2). The current draft has since moved:
// subtitle, description, level, price and hours all differ below.
setPublishedSnapshot(MOCK_IN_REVIEW_COURSE_ID, {
  title: "Threat Hunting with Sigma",
  subtitle: "Detection engineering for blue teams.",
  description:
    "An introduction to Sigma rules for blue teams: what detections are, how to write them, and how to keep them from firing on benign traffic.",
  category: "Cybersecurity",
  level: "advanced",
  language: "English",
  price_cents: 199900,
  estimated_hours: 10,
});

// Ensure every course has a dedicated final assessment after all modules
for (const course of MOCK_COURSES) {
  const hasFinal = course.syllabus.some(
    (sec) => sec.id.includes("final") || sec.title.toLowerCase().includes("final"),
  );
  if (!hasFinal) {
    course.syllabus.push(sFinal(course.id, course.title, course.syllabus.length + 1));
  }
}

/** Draft courses exist but are excluded from the public catalog. */
export const MOCK_COURSES_BY_ID = new Map(
  MOCK_COURSES.map((course) => [course.id, course]),
);

/** Published marketplace courses, appended to the shared fixture store. */
const MARKETPLACE_COURSES: Course[] = MARKETPLACE_COURSE_SPECS.map(marketplaceCourseFromSpec);

for (const course of MARKETPLACE_COURSES) {
  if (!MOCK_COURSES_BY_ID.has(course.id)) {
    MOCK_COURSES.push(course);
    MOCK_COURSES_BY_ID.set(course.id, course);
  }
}

/**
 * F7 admin helpers — mutate the fixture store the way the real CMS writes
 * the `courses` table. `upsertCourse` adds or patches in place so every
 * consumer (catalog, detail, player) sees the change immediately.
 */
export function upsertCourse(course: Course): Course {
  const existing = MOCK_COURSES_BY_ID.get(course.id);
  if (existing) {
    Object.assign(existing, course);
  } else {
    MOCK_COURSES.push(course);
    MOCK_COURSES_BY_ID.set(course.id, course);
  }
  return course;
}

export function deleteCourseById(courseId: string): boolean {
  const index = MOCK_COURSES.findIndex((c) => c.id === courseId);
  if (index === -1) return false;
  MOCK_COURSES.splice(index, 1);
  MOCK_COURSES_BY_ID.delete(courseId);
  return true;
}

export const MOCK_DRAFT_COURSE_ID = "1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e";
export const MOCK_ENROLLED_COURSE_ID = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";
// Go DSA course — seeded as fully completed for the demo learner.
export const MOCK_COMPLETED_COURSE_ID = "f6a7b8c9-d0e1-4f2a-3b4c-5d6e7f8a9b0c";
// Linux Fundamentals course — seeded as a fresh 0% enrollment.
export const MOCK_FRESH_COURSE_ID = "d4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a";
export const MOCK_EXPIRED_MANIFEST_LESSON_ID = "a1b2c3d4-0010";

export function courseToSummary(course: Course): CourseSummary {
  const format = course.format ?? (
    course.title.includes("Web App") ? "lab" :
      course.title.includes("React") ? "project" :
        course.title.includes("Algorithms") ? "judge" : "video"
  );
  const career_track = course.career_track ?? (
    course.category === "Web Development" ? "web_development" :
      course.category === "Cloud & DevOps" ? "cloud" :
        course.category === "Programming" ? "interview_prep" : "cyber_security"
  );
  return {
    id: course.id,
    title: course.title,
    subtitle: course.subtitle,
    category: course.category,
    level: course.level,
    rating: course.rating,
    review_count: course.review_count,
    price_cents: course.price_cents,
    enrolled_count: course.enrolled_count,
    estimated_hours: course.estimated_hours,
    total_lessons: course.syllabus.reduce(
      (count, section) => count + section.lessons.length,
      0,
    ),
    instructor_name: course.instructor.display_name,
    language: course.language,
    cover_hue: hueForId(course.id),
    format,
    career_track,
    is_project_based: course.is_project_based ?? (format === "project" || format === "lab"),
    certificate_included: course.certificate_included ?? true,
  };
}
