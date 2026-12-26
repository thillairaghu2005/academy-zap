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
| Assessment vertical slice | MCQ attempts, server grading, final results, telemetry, and assessment events implemented |
| Event bus | Redis Streams producer/consumer and PostgreSQL idempotency markers implemented |
| Gamification Phase 0 | Course/assessment events flow through Integrity Gate, hash-chained ledger, and ProgressContext |
| Database | PostgreSQL 16/TimescaleDB with Alembic subsystem heads merged into one release head |

## Deferred Vertical Slices

| Area | Classification | Current behavior |
|---|---|---|
| Judge execution | D | Typed, authenticated, rate-limited 501; no code is executed |
| Lab provisioning | D | Typed, authenticated 501; no session or sandbox is provisioned |
| Lab terminal | D | Authenticated and ownership/expiry checked, then explicit WebSocket 4501 |
| Assessment grading beyond MCQ | D | Short-answer and code grading remain deferred; MCQ grading is live |
| SSE judge/gamification updates | D | No fake stream and no polling substitute is exposed |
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
