import type { SessionUser } from "@/lib/contracts/session";

/**
 * Mock session fixtures.
 *
 * Realistic enough to exercise every session state the shell needs:
 * authenticated (demo learner), and the admin variant used to gate the
 * Admin/CMS route (F7).
 */

export const MOCK_LEARNER: SessionUser = {
  id: "demo-user-001",
  display_name: "Raghunandhan",
  email: "demo@zapsters.dev",
  avatar_url: null,
  role: "student",
};

export const MOCK_ADMIN: SessionUser = {
  id: "7f3b2c4d-1a9e-4f6b-8c0d-5e2a9f3b7c81",
  display_name: "Priya Nair",
  email: "admin@zapsters.dev",
  avatar_url: null,
  role: "admin",
};

export const MOCK_SUPER_ADMIN: SessionUser = {
  id: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
  display_name: "Arjun Mehta",
  email: "superadmin@zapsters.dev",
  avatar_url: null,
  role: "super_admin",
};

export const MOCK_INSTRUCTOR: SessionUser = {
  id: "9f3b2c4d-1a9e-4f6b-8c0d-5e2a9f3b7c81",
  display_name: "Sana Iyer",
  email: "instructor@zapsters.dev",
  avatar_url: null,
  role: "author",
};

export const MOCK_INTERN: SessionUser = {
  id: "4c6e8a0b-2d3f-4a5b-8c7d-1e9f3a5b7c9d",
  display_name: "Kiran Rao",
  email: "intern@zapsters.dev",
  avatar_url: null,
  role: "intern",
};

/**
 * Mock reviewer identities for the F7 two-person review flow. With no real
 * auth yet, the "different reviewer" rule needs a picker of fake admins —
 * this is that pool (build.md F7: mirror the rule even before it's
 * enforced by the demo service). The submitted_by of seeded in-review courses
 * points at one of these so the rule is actually exercisable.
 */
export const MOCK_REVIEWERS: SessionUser[] = [
  MOCK_ADMIN,
  {
    id: "2a4c6e8f-0b1d-4c3e-8f5a-9b7c1d3e5f7a",
    display_name: "Meera Patel",
    email: "meera@zapsters.dev",
    avatar_url: null,
    role: "admin",
  },
  {
    id: "3b5d7f9a-1c2e-4d4f-9a6b-0c8d2e4f6a8b",
    display_name: "Diego Fernández",
    email: "diego@zapsters.dev",
    avatar_url: null,
    role: "admin",
  },
];
