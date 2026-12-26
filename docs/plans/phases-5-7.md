# Plan: Phases 5 to 7 (customers, judge, internships)

Written 2026-12-27. Builds on `phase-3`. Page details are in `docs/routes.md`.

## Order

**5 Customers → 6 Judge → 7 Internships**, then 8 Engagement, 4 Payments, 9 Launch.
Judge comes before internships because screening tasks and task checks use it.
Virtual labs are left out until you ask for them.

## Where we start

| Area | Today |
|---|---|
| Customers | Users list with search and role filter, role/status changes, course access grant and revoke, audit log. Support screens save to browser fixtures only; there is no support backend. |
| Judge | Problem list and detail, submit, queue, worker, Python sandbox. No problem authoring API. 21 sandbox tests fail locally (temp folder is unreadable to the sandbox user). |
| Internships | Only the `intern` role. No pages, tables or API. |

## Phase 5: customers

| Build | Pages |
|---|---|
| Support tickets backend, internal notes for staff | `/support/*`, `/admin/support/*` |
| Customer record: profile, enrolments, progress, certificates, tickets, staff notes, grant access | `/admin/users/[id]` |
| User filters (status, last active, tag), tags, bulk enrol, CSV export | `/admin/users` |
| Saved filters | `/admin/segments` |
| CSV import with enrolment | `/admin/users/import` |

Left out: orders, payments, refunds and spend filters (Payments); emails (Engagement); **log in as the user**, which lets staff act as a customer and deserves its own decision.

Imported users get no password. An admin copies a one-time set-password link until email exists.

## Phase 6: judge (no labs)

| Build | Pages |
|---|---|
| Fix the sandbox so it can read its temp folder | none |
| Problem authoring: statement, samples, hidden tests, limits, publish | `/admin/problems` |
| Problem list and solving on the real backend, submission history | `/judge`, `/judge/[id]` |
| Local setup: run the judge worker where it can start Docker | README |

Left out: contests, other languages, labs. The production sandbox (gVisor on Kubernetes) is set up and tested at Launch; until then, do not open the judge to the public.

## Phase 7: internships

| Step | Build | Pages |
|---|---|---|
| 7a Apply | Programs, public listing, application with résumé (private S3), links and a judge screening task; applicant pipeline; accepting an offer gives the `intern` role | `/internships`, `/internships/[id]`, `/internships/applications`, `/admin/internships`, `.../applications` |
| 7b Work | Task templates and assignment, task board, submissions, automatic judge check, staff review, resources, weekly check-ins | `/internship/[id]` (tasks, resources, checkins), `.../interns`, `.../tasks`, `.../resources`, `/admin/internships/review` |
| 7c Finish | Mid-term and final rubric evaluations, completion rules, signed certificate and letter on the existing verify page | `.../feedback`, `.../certificate`, `.../completion` |

Left out: internship reports, emails.

## Defaults I chose (change any before the build starts)

| Question | Default |
|---|---|
| Are internships paid? | No money moves. A program shows a stipend amount or "unpaid" as text. |
| Attendance or hours tracking? | Weekly check-ins only. |
| Who is a mentor? | Any staff user (author, admin, super admin) assigned to the program. No new role. |
| Résumé format | PDF up to 5 MB |

## How it gets built without you

- One branch per phase (`phase-5`, `phase-6`, `phase-7`), each from the last.
- Each step: shared contract first, then parallel subagents on separate files (backend, then frontend), as in Phase 3.
- No test-first. Keep a few checks on access rules: a learner can't see another's tickets, applications, submissions or résumé; staff-only routes refuse learners; hidden test cases are never served.
- A step is committed when `pnpm lint && pnpm typecheck && pnpm test && pnpm build` and the backend `ruff`, `mypy`, `lint-imports` and `pytest` pass.
- **No screenshot approval stops.** UI follows `docs/design-system.md`; screenshots are saved for you to look at afterwards.
- Demo mode keeps working.
- Nothing is pushed, merged or deployed.
- It stops to ask only if something would delete data, cost money, or need your accounts or secrets.
