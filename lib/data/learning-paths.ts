import type { Enrollment } from "@/lib/contracts/content";
import type { LabSession } from "@/lib/contracts/lab";
import type { AssessmentAttempt } from "@/lib/contracts/assessment";
import type {
  EarnedCertificate,
  LearningPath,
  PathMilestone,
  PathProgressSnapshot,
  PlatformAnnouncement,
  TechnologyCategory,
} from "@/lib/contracts/learning-path";
import {
  DEMO_STORAGE_KEYS,
  readDemoStorage,
  writeDemoStorage,
} from "@/lib/fixtures/store/storage";

/* ------------------------------------------------------------------ */
/*  Technology Categories (Manageable via Admin CMS)                   */
/* ------------------------------------------------------------------ */

export const DEFAULT_CATEGORIES: TechnologyCategory[] = [
  {
    id: "cat-ai-ml",
    name: "AI & ML",
    slug: "ai-ml",
    description: "Machine learning foundations, PyTorch deep learning, RAG pipelines, and model evaluation.",
    displayOrder: 1,
    active: true,
  },
  {
    id: "cat-cybersecurity",
    name: "Cybersecurity",
    slug: "cybersecurity",
    description: "Defensive operations, offensive web testing, network forensics, and security automation.",
    displayOrder: 2,
    active: true,
  },
  {
    id: "cat-cloud",
    name: "Cloud Computing",
    slug: "cloud-computing",
    description: "Resilient VPC topologies, IAM least-privilege boundaries, and multi-zone failover design.",
    displayOrder: 3,
    active: true,
  },
  {
    id: "cat-software",
    name: "Software Development",
    slug: "software-development",
    description: "Modular software architecture, typed Python systems, and algorithmic problem solving.",
    displayOrder: 4,
    active: true,
  },
  {
    id: "cat-web",
    name: "Web Development",
    slug: "web-development",
    description: "Full-stack React 19, TypeScript state modeling, Next.js App Router, and Node.js APIs.",
    displayOrder: 5,
    active: true,
  },
  {
    id: "cat-mobile",
    name: "Mobile Development",
    slug: "mobile-development",
    description: "Offline-first cross-platform mobile architecture, native navigation, and rendering performance.",
    displayOrder: 6,
    active: true,
  },
  {
    id: "cat-data",
    name: "Data Science & Analytics",
    slug: "data-science-analytics",
    description: "Distributed data pipelines, dimensional warehouse modeling, and automated data contracts.",
    displayOrder: 7,
    active: true,
  },
  {
    id: "cat-devops",
    name: "DevOps & Infrastructure",
    slug: "devops-infrastructure",
    description: "Docker, Kubernetes, Terraform infrastructure-as-code, and continuous delivery reliability.",
    displayOrder: 8,
    active: true,
  },
  {
    id: "cat-game",
    name: "Game Development",
    slug: "game-development",
    description: "Deterministic simulation loops, Entity Component Systems, and spatial collision engines.",
    displayOrder: 9,
    active: true,
  },
  {
    id: "cat-iot",
    name: "Internet of Things",
    slug: "internet-of-things",
    description: "Constrained edge telemetry, MQTT mutual TLS security, and verified OTA rollouts.",
    displayOrder: 10,
    active: true,
  },
  {
    id: "cat-emerging",
    name: "Emerging Technologies",
    slug: "emerging-technologies",
    description: "Hash-chained audit ledgers, Ed25519 verifiable credentials, and zero-knowledge computation.",
    displayOrder: 11,
    active: true,
  },
];

/* ------------------------------------------------------------------ */
/*  6 Structured Role-Based Learning Paths                             */
/*  Every milestone links to real courses, labs, assessments & judge   */
/* ------------------------------------------------------------------ */

export const DEFAULT_LEARNING_PATHS: LearningPath[] = [
  {
    id: "path-cybersecurity-pro",
    slug: "cybersecurity-professional",
    role: "Cybersecurity Practitioner",
    title: "Cybersecurity Professional Path",
    summary:
      "Progress from Linux shell fluency and packet analysis to offensive web testing, SOC triage, and verified defense.",
    description:
      "Designed for aspiring security engineers and analysts. You start by mastering Linux internals and TCP/IP networking, automate triage in Python, exploit and patch OWASP Top 10 flaws inside isolated sandboxes, and prove readiness through timed assessments.",
    category: "Cybersecurity",
    difficulty: "Professional",
    targetAudience: [
      "Aspiring SOC analysts and detection engineers",
      "Systems engineers transitioning into security operations",
      "Developers who want to audit and harden production web apps",
    ],
    prerequisites: [
      "Basic familiarity with filesystems, terminals, and HTTP requests",
      "Foundational programming comfort in any language",
    ],
    skills: ["Linux Security", "Python Automation", "TCP/IP Forensics", "OWASP Top 10", "SOC Triage"],
    estimatedHours: 38,
    ceus: 3.8,
    xpReward: 9200,
    credentialTitle: "Zapsters Verified Cybersecurity Practitioner",
    status: "published",
    completionRequirements: [
      "Complete all 4 core cybersecurity courses and their knowledge checks",
      "Verify every objective inside the Linux and Web App Security sandboxes",
      "Pass both Cybersecurity Foundations and Web Security Essentials assessments (>= 70%)",
    ],
    capstoneProject: {
      title: "Multi-Host Incident Triage & Hardening Report",
      description:
        "Investigate a simulated web exploitation chain, isolate the vulnerable SQL query, and produce a detection & remediation brief.",
      deliverable: "Verified Lab Objectives + Web Security Assessment Pass",
    },
    stages: [
      {
        stageNumber: 1,
        title: "Stage 1 · Systems & Network Foundations",
        subtitle: "Establish command-line fluency and protocol-level network visibility.",
        milestones: [
          {
            id: "cyber-m1",
            title: "Linux Fundamentals for Hackers",
            description: "Navigate filesystems, audit permissions, and harden SSH access.",
            kind: "course",
            targetId: "d4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a",
            durationLabel: "6h",
            xpReward: 1200,
            url: "/courses/d4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a",
          },
          {
            id: "cyber-m2",
            title: "Networking Basics",
            description: "Read OSI layers, subnet IPv4 ranges, and trace TCP/DNS flows.",
            kind: "course",
            targetId: "0a1b2c3d-4e5f-4a6b-7c8d-9e0f1a2b3c4d",
            durationLabel: "6h",
            xpReward: 1000,
            url: "/courses/0a1b2c3d-4e5f-4a6b-7c8d-9e0f1a2b3c4d",
          },
          {
            id: "cyber-m3",
            title: "Linux Fundamentals Sandbox Lab",
            description: "Connect to a live shell and capture verification flags.",
            kind: "lab",
            targetId: "lab-linux-fundamentals",
            durationLabel: "25m",
            xpReward: 800,
            url: "/labs/lab-linux-fundamentals",
          },
        ],
      },
      {
        stageNumber: 2,
        title: "Stage 2 · Security Automation & Operations",
        subtitle: "Automate log triage in Python and run SOC alert workflows.",
        milestones: [
          {
            id: "cyber-m4",
            title: "Python for Security Analysts",
            description: "Parse auth logs, batch-process IoCs, and automate network sweeps.",
            kind: "course",
            targetId: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
            durationLabel: "9h",
            xpReward: 1600,
            url: "/courses/a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
          },
          {
            id: "cyber-m5",
            title: "Security Operations & Alert Triage",
            description: "Separate true positives from noise and write incident escalations.",
            kind: "course",
            targetId: "soc-analyst-fundamentals",
            durationLabel: "7h",
            xpReward: 1400,
            url: "/courses/soc-analyst-fundamentals",
          },
          {
            id: "cyber-m6",
            title: "Cybersecurity Foundations Check",
            description: "Timed mixed-format exam covering networking, crypto, and Python.",
            kind: "assessment",
            targetId: "assess-cyber-foundations",
            durationLabel: "15m",
            xpReward: 1000,
            url: "/assessments/assess-cyber-foundations",
          },
        ],
      },
      {
        stageNumber: 3,
        title: "Stage 3 · Offensive Testing & Capstone Proof",
        subtitle: "Exploit web vulnerabilities responsibly and prove defensive mastery.",
        milestones: [
          {
            id: "cyber-m7",
            title: "Offensive Web App Testing",
            description: "Audit OWASP Top 10 flaws, SQL injection, and session tampering.",
            kind: "course",
            targetId: "b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e",
            durationLabel: "10h",
            xpReward: 1800,
            url: "/courses/b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e",
          },
          {
            id: "cyber-m8",
            title: "Offensive Web App Testing Sandbox",
            description: "Recon a target service, exploit SQLi, and escalate session access.",
            kind: "lab",
            targetId: "lab-web-app-testing",
            durationLabel: "50m",
            xpReward: 1200,
            url: "/labs/lab-web-app-testing",
          },
          {
            id: "cyber-m9",
            title: "Web Security Essentials Assessment",
            description: "Final graded assessment combining OWASP theory and sanitization code.",
            kind: "assessment",
            targetId: "assess-web-security",
            durationLabel: "20m",
            xpReward: 1500,
            url: "/assessments/assess-web-security",
          },
        ],
      },
    ],
  },
  {
    id: "path-fullstack-dev",
    slug: "full-stack-developer",
    role: "Full-Stack Systems Developer",
    title: "Full-Stack Developer Path",
    summary:
      "Build type-safe React frontends, high-concurrency backend APIs, and production Next.js systems verified by automated tests.",
    description:
      "Take your engineering skills from typed frontend state machines to resilient server APIs and algorithmic correctness. Every module pairs architectural reasoning with hands-on code execution in the Judge Engine.",
    category: "Web Development",
    difficulty: "Associate",
    targetAudience: [
      "Frontend engineers stepping into full-stack system ownership",
      "Backend developers modernizing their TypeScript and React craft",
      "Software engineers preparing for production architecture roles",
    ],
    prerequisites: [
      "Comfort with JavaScript/TypeScript syntax and HTTP fundamentals",
      "Basic understanding of relational databases and REST endpoints",
    ],
    skills: ["React 19", "TypeScript 5", "Next.js App Router", "Node.js APIs", "Algorithms"],
    estimatedHours: 36,
    ceus: 3.6,
    xpReward: 7800,
    credentialTitle: "Zapsters Full-Stack Developer Credential",
    status: "published",
    completionRequirements: [
      "Complete React & TypeScript Deep Dive, Next.js Systems, and Node.js APIs",
      "Solve core algorithmic verification problems in the Judge Engine",
      "Pass the Web Security Essentials assessment to prove secure coding practices",
    ],
    capstoneProject: {
      title: "Idempotent Full-Stack Commerce & Auth Service",
      description:
        "Architect server/client boundaries, session cookies, and idempotent API mutations with full contract test coverage.",
      deliverable: "Completed Full-Stack Courses + Accepted Judge Submissions",
    },
    stages: [
      {
        stageNumber: 1,
        title: "Stage 1 · Type-Safe Frontend Architecture",
        subtitle: "Eliminate impossible UI states and master React 19 rendering patterns.",
        milestones: [
          {
            id: "fs-m1",
            title: "React & TypeScript Deep Dive",
            description: "Discriminated unions, TanStack Query caching, and render optimization.",
            kind: "course",
            targetId: "c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f",
            durationLabel: "11h",
            xpReward: 1800,
            url: "/courses/c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f",
          },
          {
            id: "fs-m2",
            title: "Judge Challenge: Valid Parentheses",
            description: "Implement deterministic stack validation in the Code Judge.",
            kind: "challenge",
            targetId: "p-valid-parens",
            durationLabel: "10m",
            xpReward: 600,
            url: "/judge/p-valid-parens",
          },
        ],
      },
      {
        stageNumber: 2,
        title: "Stage 2 · Full-Stack & Backend Engineering",
        subtitle: "Design resilient APIs, server components, and modular boundaries.",
        milestones: [
          {
            id: "fs-m3",
            title: "Full-Stack Systems with Next.js App Router",
            description: "Server/client boundaries, HttpOnly session auth, and caching.",
            kind: "course",
            targetId: "full-stack-nextjs",
            durationLabel: "12h",
            xpReward: 2000,
            url: "/courses/full-stack-nextjs",
          },
          {
            id: "fs-m4",
            title: "High-Concurrency Node.js APIs",
            description: "Idempotent writes, background job queues, and observability.",
            kind: "course",
            targetId: "nodejs-backend-engineering",
            durationLabel: "8h",
            xpReward: 1500,
            url: "/courses/nodejs-backend-engineering",
          },
        ],
      },
      {
        stageNumber: 3,
        title: "Stage 3 · Architecture & Application Security",
        subtitle: "Harden web outputs and prove architectural discipline.",
        milestones: [
          {
            id: "fs-m5",
            title: "Modular Software Architecture & Domain Modeling",
            description: "Manage coupling and draw clean module boundaries.",
            kind: "course",
            targetId: "clean-code-software-architecture",
            durationLabel: "7h",
            xpReward: 1400,
            url: "/courses/clean-code-software-architecture",
          },
          {
            id: "fs-m6",
            title: "Web Security Essentials Assessment",
            description: "Verify XSS escaping, CSRF defenses, and access-control judgment.",
            kind: "assessment",
            targetId: "assess-web-security",
            durationLabel: "20m",
            xpReward: 1200,
            url: "/assessments/assess-web-security",
          },
        ],
      },
    ],
  },
  {
    id: "path-cloud-engineering",
    slug: "cloud-engineering",
    role: "Cloud Solutions Engineer",
    title: "Cloud Engineering Path",
    summary:
      "Architect secure multi-zone cloud networks, IAM policies, and resilient workloads with hands-on infrastructure verification.",
    description:
      "Build production-grade cloud infrastructure competencies from network segmentation and least-privilege IAM to automated compliance drift detection and multi-region resilience.",
    category: "Cloud Computing",
    difficulty: "Professional",
    targetAudience: [
      "Cloud engineers and solutions architects",
      "Systems administrators moving to cloud-native infrastructure",
      "Platform engineers responsible for security and reliability",
    ],
    prerequisites: [
      "Working knowledge of TCP/IP networking and DNS",
      "Comfort operating in a Linux command-line shell",
    ],
    skills: ["VPC Segmentation", "IAM Least Privilege", "KMS Encryption", "Terraform IaC", "Cloud Security"],
    estimatedHours: 32,
    ceus: 3.2,
    xpReward: 8400,
    credentialTitle: "Zapsters Cloud Engineering Specialist",
    status: "published",
    completionRequirements: [
      "Complete Cloud Architecture Foundations, Cloud Security Essentials, and IaC Automation",
      "Verify network reconnaissance and Linux operations in sandbox labs",
      "Pass the Linux Operations Quiz and Cybersecurity Foundations assessment",
    ],
    capstoneProject: {
      title: "Zero-Ingress Private VPC & Compliance Blueprint",
      description:
        "Design a segmented VPC with private compute subnets, KMS envelope encryption, and automated drift remediation.",
      deliverable: "Completed Cloud Courses + Verified Network Lab",
    },
    stages: [
      {
        stageNumber: 1,
        title: "Stage 1 · Cloud & Network Baseline",
        subtitle: "Master VPC networking, subnet routing, and foundational cloud services.",
        milestones: [
          {
            id: "cld-m1",
            title: "Cloud Architecture & High-Availability Systems",
            description: "VPC CIDR planning, IAM federation, and multi-AZ resilience.",
            kind: "course",
            targetId: "aws-cloud-foundations",
            durationLabel: "8h",
            xpReward: 1500,
            url: "/courses/aws-cloud-foundations",
          },
          {
            id: "cld-m2",
            title: "Network Reconnaissance Lab",
            description: "Map private network segments and fingerprint active services.",
            kind: "lab",
            targetId: "lab-network-recon",
            durationLabel: "40m",
            xpReward: 1000,
            url: "/labs/lab-network-recon",
          },
        ],
      },
      {
        stageNumber: 2,
        title: "Stage 2 · Cloud Hardening & Infrastructure as Code",
        subtitle: "Codify infrastructure safely and prevent configuration drift.",
        milestones: [
          {
            id: "cld-m3",
            title: "Cloud Security Essentials",
            description: "IAM policy guardrails, centralized logging, and KMS encryption.",
            kind: "course",
            targetId: "e5f6a7b8-c9d0-4e1f-2a3b-4c5d6e7f8a9b",
            durationLabel: "9h",
            xpReward: 1800,
            url: "/courses/e5f6a7b8-c9d0-4e1f-2a3b-4c5d6e7f8a9b",
          },
          {
            id: "cld-m4",
            title: "Infrastructure as Code & Policy Automation",
            description: "Manage Terraform state, modules, and pre-apply policy checks.",
            kind: "course",
            targetId: "terraform-infrastructure-as-code",
            durationLabel: "6h",
            xpReward: 1400,
            url: "/courses/terraform-infrastructure-as-code",
          },
        ],
      },
      {
        stageNumber: 3,
        title: "Stage 3 · Operational Verification",
        subtitle: "Validate operating systems and security baseline knowledge under time constraints.",
        milestones: [
          {
            id: "cld-m5",
            title: "Linux Operations Quiz",
            description: "Prove permission, process, and shell pipeline fluency.",
            kind: "assessment",
            targetId: "assess-linux-ops",
            durationLabel: "8m",
            xpReward: 900,
            url: "/assessments/assess-linux-ops",
          },
          {
            id: "cld-m6",
            title: "Cybersecurity Foundations Check",
            description: "Demonstrate cryptographic, network, and access-control mastery.",
            kind: "assessment",
            targetId: "assess-cyber-foundations",
            durationLabel: "15m",
            xpReward: 1200,
            url: "/assessments/assess-cyber-foundations",
          },
        ],
      },
    ],
  },
  {
    id: "path-ai-ml",
    slug: "ai-machine-learning",
    role: "AI & ML Systems Engineer",
    title: "AI and Machine Learning Path",
    summary:
      "Move from statistical validation and Python engineering to PyTorch deep learning and production RAG pipelines.",
    description:
      "A rigorous engineering pathway covering supervised learning without data leakage, PyTorch training and inference optimization, and retrieval-augmented LLM systems with automated evaluation harnesses.",
    category: "AI & ML",
    difficulty: "Associate",
    targetAudience: [
      "Software engineers transitioning into ML and LLM systems engineering",
      "Data practitioners building production AI workflows",
      "Technical leads evaluating model quality, latency, and guardrails",
    ],
    prerequisites: [
      "Working fluency in Python and linear algebra basics",
      "Familiarity with REST APIs and JSON data structures",
    ],
    skills: ["Python Typing", "Supervised ML", "PyTorch", "RAG Pipelines", "LLM Evals"],
    estimatedHours: 40,
    ceus: 4.0,
    xpReward: 8800,
    credentialTitle: "Zapsters AI & ML Systems Engineer",
    status: "published",
    completionRequirements: [
      "Complete Production Python, ML Foundations, PyTorch Systems, and Generative AI Engineering",
      "Solve algorithmic optimization problems in the Judge Engine",
      "Pass all module knowledge checks and final course assessments (>= 80%)",
    ],
    capstoneProject: {
      title: "Evaluated Hybrid-Retrieval RAG Service",
      description:
        "Design a retrieval pipeline with deterministic regression evals, structured JSON outputs, and prompt-injection defenses.",
      deliverable: "Completed AI/ML Curriculum + Judge Algorithmic Verification",
    },
    stages: [
      {
        stageNumber: 1,
        title: "Stage 1 · Python & Algorithmic Foundations",
        subtitle: "Write clean, typed Python and sharpen data-structure performance.",
        milestones: [
          {
            id: "ai-m1",
            title: "Production Python Engineering",
            description: "Master data models, typing protocols, generators, and testing.",
            kind: "course",
            targetId: "python-programming-masterclass",
            durationLabel: "10h",
            xpReward: 1600,
            url: "/courses/python-programming-masterclass",
          },
          {
            id: "ai-m2",
            title: "Judge Challenge: Maximum Subarray",
            description: "Optimize dynamic-programming sequence scoring in the Judge.",
            kind: "challenge",
            targetId: "p-max-subarray",
            durationLabel: "15m",
            xpReward: 700,
            url: "/judge/p-max-subarray",
          },
        ],
      },
      {
        stageNumber: 2,
        title: "Stage 2 · Machine Learning & Deep Learning",
        subtitle: "Train honest models, prevent leakage, and master PyTorch internals.",
        milestones: [
          {
            id: "ai-m3",
            title: "Machine Learning Engineering Foundations",
            description: "Cross-validation, ensembles, regularization, and metric design.",
            kind: "course",
            targetId: "machine-learning-foundations",
            durationLabel: "9h",
            xpReward: 1800,
            url: "/courses/machine-learning-foundations",
          },
          {
            id: "ai-m4",
            title: "Deep Learning Systems with PyTorch",
            description: "Custom training loops, transformers, and batch inference serving.",
            kind: "course",
            targetId: "deep-learning-pytorch",
            durationLabel: "13h",
            xpReward: 2400,
            url: "/courses/deep-learning-pytorch",
          },
        ],
      },
      {
        stageNumber: 3,
        title: "Stage 3 · Production Generative AI",
        subtitle: "Ship retrieval pipelines with deterministic evals and safety guardrails.",
        milestones: [
          {
            id: "ai-m5",
            title: "Production Generative AI & RAG Pipelines",
            description: "Hybrid vector retrieval, tool calling, and red-team defenses.",
            kind: "course",
            targetId: "generative-ai-engineering",
            durationLabel: "8h",
            xpReward: 2000,
            url: "/courses/generative-ai-engineering",
          },
        ],
      },
    ],
  },
  {
    id: "path-data-engineering",
    slug: "data-engineering",
    role: "Data & Analytics Engineer",
    title: "Data Engineering Path",
    summary:
      "Engineer idempotent data pipelines, dimensional schemas, and high-throughput algorithmic transformations.",
    description:
      "Master the software engineering practices behind reliable data platforms: typed Python data processing, partitioned columnar storage, schema contracts, and algorithmic efficiency.",
    category: "Data Science & Analytics",
    difficulty: "Associate",
    targetAudience: [
      "Data analysts moving into production data engineering",
      "Backend engineers owning ETL and warehouse pipelines",
      "Software developers building high-volume ingestion systems",
    ],
    prerequisites: [
      "Basic SQL querying familiarity",
      "Introductory Python programming experience",
    ],
    skills: ["Data Pipelines", "Dimensional Modeling", "Python", "Data Contracts", "Algorithms"],
    estimatedHours: 29,
    ceus: 2.9,
    xpReward: 6400,
    credentialTitle: "Zapsters Data Engineering Practitioner",
    status: "published",
    completionRequirements: [
      "Complete Production Python Engineering, Data Pipelines, and Go Data Structures",
      "Pass two algorithmic optimization problems in the Code Judge",
      "Complete all module knowledge checks with >= 80%",
    ],
    capstoneProject: {
      title: "Idempotent Partitioned Warehouse Pipeline",
      description:
        "Design a backfill-safe ETL workflow with Parquet partitioning and automated schema contract assertions.",
      deliverable: "Completed Data Engineering Courses + Judge Verification",
    },
    stages: [
      {
        stageNumber: 1,
        title: "Stage 1 · Data Processing Languages & Structures",
        subtitle: "Write memory-safe streaming code and reason about Big-O complexity.",
        milestones: [
          {
            id: "data-m1",
            title: "Production Python Engineering",
            description: "Generators, lazy iterators, and typed transformation modules.",
            kind: "course",
            targetId: "python-programming-masterclass",
            durationLabel: "10h",
            xpReward: 1600,
            url: "/courses/python-programming-masterclass",
          },
          {
            id: "data-m2",
            title: "Data Structures & Algorithms in Go",
            description: "Trees, heaps, graph traversal, and complexity bounds.",
            kind: "course",
            targetId: "f6a7b8c9-d0e1-4f2a-3b4c-5d6e7f8a9b0c",
            durationLabel: "9h",
            xpReward: 1600,
            url: "/courses/f6a7b8c9-d0e1-4f2a-3b4c-5d6e7f8a9b0c",
          },
        ],
      },
      {
        stageNumber: 2,
        title: "Stage 2 · Distributed Pipelines & Warehouse Design",
        subtitle: "Model star schemas and eliminate pipeline backfills and skew.",
        milestones: [
          {
            id: "data-m3",
            title: "Distributed Data Pipelines & Analytics Engineering",
            description: "Columnar layouts, idempotent jobs, and schema quality contracts.",
            kind: "course",
            targetId: "data-engineering-pipelines",
            durationLabel: "10h",
            xpReward: 2000,
            url: "/courses/data-engineering-pipelines",
          },
          {
            id: "data-m4",
            title: "Judge Challenge: Two Sum",
            description: "Prove hash-index lookup optimization in the Judge Engine.",
            kind: "challenge",
            targetId: "p-two-sum",
            durationLabel: "12m",
            xpReward: 500,
            url: "/judge/p-two-sum",
          },
        ],
      },
    ],
  },
  {
    id: "path-devops-engineering",
    slug: "devops-engineering",
    role: "DevOps & Site Reliability Engineer",
    title: "DevOps Engineering Path",
    summary:
      "Standardize container delivery, Kubernetes orchestration, Terraform IaC, and zero-downtime CI/CD pipelines.",
    description:
      "Learn how modern platform teams ship reliably at scale: Linux process mastery, immutable Docker builds, Kubernetes troubleshooting, Terraform policy gates, and progressive canary rollouts.",
    category: "DevOps & Infrastructure",
    difficulty: "Professional",
    targetAudience: [
      "DevOps engineers and site reliability practitioners",
      "Backend engineers automating deployment and infrastructure",
      "System administrators transitioning to Kubernetes and GitOps",
    ],
    prerequisites: [
      "Basic command-line experience and Git workflow familiarity",
      "Understanding of HTTP services and environment configuration",
    ],
    skills: ["Docker", "Kubernetes", "Terraform", "CI/CD Pipelines", "Linux Operations"],
    estimatedHours: 30,
    ceus: 3.0,
    xpReward: 7200,
    credentialTitle: "Zapsters DevOps & SRE Specialist",
    status: "published",
    completionRequirements: [
      "Complete Linux Fundamentals, Docker & Kubernetes, Terraform IaC, and CI/CD Engineering",
      "Complete the Linux Fundamentals live terminal sandbox",
      "Pass the Linux Operations Quiz (>= 60%)",
    ],
    capstoneProject: {
      title: "Automated Canary Delivery & Drift-Guarded Cluster",
      description:
        "Combine container readiness probes, Terraform policy checks, and automated rollback gates into a release blueprint.",
      deliverable: "Completed DevOps Courses + Verified Sandbox & Quiz",
    },
    stages: [
      {
        stageNumber: 1,
        title: "Stage 1 · Linux & Sandbox Foundations",
        subtitle: "Understand process signals, permissions, and live shell diagnostics.",
        milestones: [
          {
            id: "dev-m1",
            title: "Linux Fundamentals for Hackers",
            description: "Process management, shell pipelines, and system hardening.",
            kind: "course",
            targetId: "d4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a",
            durationLabel: "6h",
            xpReward: 1200,
            url: "/courses/d4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a",
          },
          {
            id: "dev-m2",
            title: "Linux Fundamentals Sandbox Lab",
            description: "Diagnose filesystems and privilege configuration in terminal.",
            kind: "lab",
            targetId: "lab-linux-fundamentals",
            durationLabel: "25m",
            xpReward: 800,
            url: "/labs/lab-linux-fundamentals",
          },
          {
            id: "dev-m3",
            title: "Linux Operations Quiz",
            description: "Timed operational assessment on chmod, signals, and pipelines.",
            kind: "assessment",
            targetId: "assess-linux-ops",
            durationLabel: "8m",
            xpReward: 800,
            url: "/assessments/assess-linux-ops",
          },
        ],
      },
      {
        stageNumber: 2,
        title: "Stage 2 · Containers, IaC & Delivery Pipelines",
        subtitle: "Orchestrate workloads and ship safely with automated rollbacks.",
        milestones: [
          {
            id: "dev-m4",
            title: "Container Orchestration with Docker & Kubernetes",
            description: "Deployments, services, ingress, and pod debugging.",
            kind: "course",
            targetId: "docker-and-kubernetes",
            durationLabel: "11h",
            xpReward: 2000,
            url: "/courses/docker-and-kubernetes",
          },
          {
            id: "dev-m5",
            title: "Infrastructure as Code & Policy Automation",
            description: "Terraform modules, remote state locking, and drift checks.",
            kind: "course",
            targetId: "terraform-infrastructure-as-code",
            durationLabel: "6h",
            xpReward: 1400,
            url: "/courses/terraform-infrastructure-as-code",
          },
          {
            id: "dev-m6",
            title: "Continuous Delivery & Release Reliability",
            description: "Parallel CI pipelines, canary rollouts, and error-budget rollbacks.",
            kind: "course",
            targetId: "cicd-engineering",
            durationLabel: "5h",
            xpReward: 1200,
            url: "/courses/cicd-engineering",
          },
        ],
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/*  Persisted Catalogs & Admin CRUD                                    */
/* ------------------------------------------------------------------ */

export function listCategories(): TechnologyCategory[] {
  const stored = readDemoStorage<TechnologyCategory[] | null>(DEMO_STORAGE_KEYS.categories, null);
  if (stored && Array.isArray(stored) && stored.length > 0) {
    return [...stored].sort((a, b) => a.displayOrder - b.displayOrder);
  }
  return DEFAULT_CATEGORIES;
}

export function saveCategories(categories: TechnologyCategory[]): void {
  writeDemoStorage(DEMO_STORAGE_KEYS.categories, categories);
}

export function listLearningPaths(includeDrafts = false): LearningPath[] {
  const stored = readDemoStorage<LearningPath[] | null>(DEMO_STORAGE_KEYS.learningPaths, null);
  const base = stored && Array.isArray(stored) && stored.length > 0 ? stored : DEFAULT_LEARNING_PATHS;
  return includeDrafts ? base : base.filter((p) => p.status === "published");
}

export function saveLearningPaths(paths: LearningPath[]): void {
  writeDemoStorage(DEMO_STORAGE_KEYS.learningPaths, paths);
}

export function getLearningPath(idOrSlug: string): LearningPath | undefined {
  return listLearningPaths(true).find((p) => p.id === idOrSlug || p.slug === idOrSlug);
}

/* ------------------------------------------------------------------ */
/*  Path Enrollment & Real Progress Calculation                        */
/* ------------------------------------------------------------------ */

type EnrollmentMap = Record<string, string[]>; // userId -> pathIds[]

export function listEnrolledPathIds(userId: string): string[] {
  if (!userId) return [];
  const all = readDemoStorage<EnrollmentMap>(DEMO_STORAGE_KEYS.pathEnrollments, {});
  return all[userId] ?? [];
}

export function enrollInLearningPath(pathId: string, userId: string): string[] {
  if (!userId) return [];
  const all = readDemoStorage<EnrollmentMap>(DEMO_STORAGE_KEYS.pathEnrollments, {});
  const current = new Set(all[userId] ?? []);
  current.add(pathId);
  const next = [...current];
  all[userId] = next;
  writeDemoStorage(DEMO_STORAGE_KEYS.pathEnrollments, all);
  return next;
}

export function computePathProgress(
  path: LearningPath,
  userId: string,
  enrollments: Enrollment[],
  labSessions: LabSession[],
  attempts: AssessmentAttempt[],
  solvedProblemIds: Set<string> = new Set(),
): PathProgressSnapshot {
  const enrolledPathIds = listEnrolledPathIds(userId);
  const allMilestones: PathMilestone[] = path.stages.flatMap((s) => s.milestones);
  const completedMilestoneIds = new Set<string>();
  const inProgressMilestoneIds = new Set<string>();

  const enrollmentByCourse = new Map(enrollments.map((e) => [e.course_id, e]));

  for (const m of allMilestones) {
    if (m.kind === "course") {
      const enr = enrollmentByCourse.get(m.targetId);
      if (enr?.status === "completed") completedMilestoneIds.add(m.id);
      else if (enr) inProgressMilestoneIds.add(m.id);
    } else if (m.kind === "lab") {
      const labSess = labSessions.filter((s) => s.lab_id === m.targetId);
      if (labSess.some((s) => s.status === "completed")) completedMilestoneIds.add(m.id);
      else if (labSess.some((s) => s.status === "running")) inProgressMilestoneIds.add(m.id);
    } else if (m.kind === "assessment") {
      const att = attempts.filter((a) => a.assessment_id === m.targetId);
      if (att.some((a) => a.passed === true)) completedMilestoneIds.add(m.id);
      else if (att.some((a) => a.status === "in_progress" || a.status === "submitted")) {
        inProgressMilestoneIds.add(m.id);
      }
    } else if (m.kind === "challenge") {
      if (solvedProblemIds.has(m.targetId)) completedMilestoneIds.add(m.id);
    }
  }

  const totalCount = allMilestones.length;
  const completedCount = completedMilestoneIds.size;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const enrolled =
    enrolledPathIds.includes(path.id) || completedCount > 0 || inProgressMilestoneIds.size > 0;

  const status: PathProgressSnapshot["status"] =
    totalCount > 0 && completedCount === totalCount
      ? "completed"
      : enrolled || completedCount > 0 || inProgressMilestoneIds.size > 0
        ? "in-progress"
        : "not-started";

  return {
    enrolled,
    completedMilestoneIds,
    inProgressMilestoneIds,
    completedCount,
    totalCount,
    progressPct,
    status,
  };
}

/* ------------------------------------------------------------------ */
/*  Announcements & Certificates Stores                                */
/* ------------------------------------------------------------------ */

const DEFAULT_ANNOUNCEMENTS: PlatformAnnouncement[] = [
  {
    id: "ann-01",
    title: "Six structured learning paths now live",
    body: "Follow end-to-end tracks across Cybersecurity, Full-Stack, Cloud, AI & ML, Data Engineering, and DevOps — each linked to live sandboxes and verified assessments.",
    audience: "all",
    publishedAt: "2026-11-18T09:00:00Z",
    authorName: "Priya Nair",
    active: true,
  },
];

export function listAnnouncements(includeInactive = false): PlatformAnnouncement[] {
  const stored = readDemoStorage<PlatformAnnouncement[] | null>(
    DEMO_STORAGE_KEYS.announcements,
    null,
  );
  const items = stored && Array.isArray(stored) ? stored : DEFAULT_ANNOUNCEMENTS;
  return includeInactive ? items : items.filter((a) => a.active);
}

export function saveAnnouncements(items: PlatformAnnouncement[]): void {
  writeDemoStorage(DEMO_STORAGE_KEYS.announcements, items);
}

export function listEarnedCertificates(userId?: string): EarnedCertificate[] {
  const all = readDemoStorage<EarnedCertificate[]>(DEMO_STORAGE_KEYS.certificates, []);
  return userId ? all.filter((c) => c.userId === userId) : all;
}

export function recordEarnedCertificate(cert: EarnedCertificate): EarnedCertificate {
  const all = readDemoStorage<EarnedCertificate[]>(DEMO_STORAGE_KEYS.certificates, []);
  const exists = all.find((c) => c.userId === cert.userId && c.courseId === cert.courseId);
  if (exists) return exists;
  const next = [cert, ...all];
  writeDemoStorage(DEMO_STORAGE_KEYS.certificates, next);
  return cert;
}
