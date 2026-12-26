# Foundation Status

This file records what is safe to expose before the first production vertical slice. A route that
is not implemented must remain an explicit typed 501 response; it must not create fake state.

## Required Now

| Area | Status |
|---|---|
| Platform health | Implemented at `/api/v1/health` |
| Authentication | Implemented with Argon2id, short-lived access JWTs, httpOnly refresh cookies, Redis denylist, origin checks, and RBAC |
| Course vertical slice | Published catalog/detail with filters, authenticated enrollment, server-derived lesson progress, and completion events implemented |
| Course authoring | Staff-only studio: create, edit, direct publish/unpublish (audited) |
| Video | Presigned upload to S3 (MinIO locally); signed playback behind the lesson access check |
| Certificates | One signed credential per finished course that includes one; public verify |
| Support and customers | Tickets with staff-only internal notes; customer record, tags, segments, CSV import with one-time set-password links. No email is sent |
| Internships | Programs, applications with private résumé upload, offers, tasks and submissions, staff review, resources, check-ins, rubric evaluations, and a signed certificate issued when the completion rules are met. No emails or reports |
| Assessment vertical slice | MCQ attempts, server grading, final results, telemetry, and assessment events implemented |
| Event bus | Redis Streams producer/consumer and PostgreSQL idempotency markers implemented |
| Gamification Phase 0 | Course/assessment events flow through Integrity Gate, hash-chained ledger, and ProgressContext |
| Judge | Python only. Staff write and publish problems; submissions are queued and graded by a worker against hidden cases. The development Docker sandbox works; the production gVisor/Kubernetes sandbox has not been run on a real cluster, so do not open the judge to the public yet. No contests or other languages |
| Database | PostgreSQL 16/TimescaleDB with Alembic subsystem heads merged into one release head |

## Deferred Vertical Slices

| Area | Classification | Current behavior |
|---|---|---|
| Lab provisioning | D | Typed, authenticated 501; no session or sandbox is provisioned |
| Lab terminal | D | Authenticated and ownership/expiry checked, then explicit WebSocket 4501 |
| Assessment grading beyond MCQ | D | Short-answer and code grading remain deferred; MCQ grading is live |
| Leaderboards/projections | D | No public projection is exposed as live data; route returns typed 501 |
| Leagues/guilds | D | No standings are calculated or exposed before their season model exists |
| Payments/webhooks | D | Hosted checkout and webhook routes return typed 501; no fulfillment occurs |
| Search/notifications/analytics | D | Routes return typed 501 until their owned stores and workers exist |

## Removed Unsafe Demo Paths

- Browser-local demo authentication was removed from the production auth path.
- SSO buttons no longer create synthetic accounts.
- The frontend uses a same-origin Next.js API proxy to FastAPI; access tokens remain in memory and
  refresh tokens remain httpOnly cookies.
- Deferred demo-state controls default to disabled and are not an authentication boundary.
