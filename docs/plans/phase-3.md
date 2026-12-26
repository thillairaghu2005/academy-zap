# Plan: Phase 3, content (studio, video, catalog, player, certificates)

Written 2026-12-26. Status: **waiting for your approval.** Builds on `phase-1-2`.

## 1. Where we start

| Area | Today |
|---|---|
| Backend | Course list and detail, enroll, lesson read, progress. No authoring or publishing. Playback returns 501. |
| Studio and admin | Screens exist but save to browser fixtures only. |
| Player | Lesson text comes from the frontend's generated curriculum (`lib/courses/lesson-content.ts`), even in backend mode. |
| Certificates | Signed credentials and a public verify page exist, but only for badges. |
| Storage | MinIO is in `backend/docker-compose.yml` and `S3_*` settings exist. Nothing uses them. |

## 2. Scope

**In:** course builder; article and video lessons; one-click publish; video and caption upload; playback with resume and speed; catalog search and filters; course certificates and a `/certificates` page.

**Out (Phase 3b or later):** CMS pages, media library, blog and help posts, SEO screens, quiz builder, ratings and reviews, lesson Q&A, AI tutor, notes search, transcripts and chapters, adaptive (HLS) video, Meilisearch, `/my-learning`.

Demo mode keeps working on fixtures.

## 3. Design

### Publishing
- `draft -> published`, no review step. Any studio user (author, admin, super_admin) creates, edits, publishes and unpublishes, their own courses included.
- `in_review`, `submitted_by` and the reviewer picker are not used. The database columns stay; the frontend review screens are removed.
- A published course is read-only. Unpublish returns it to draft.
- Saving a syllabus **updates sections and lessons by id**. Delete-and-recreate would cascade away learners' progress.
- Publishing refuses a course with no lessons, an article with no text, or a video lesson with no file.
- Publish and unpublish are written to the audit log.

### Video on AWS
- Private S3 bucket. Production playback is a CloudFront signed URL; locally it is a MinIO presigned URL. One setting (`CLOUDFRONT_DOMAIN`) switches them.
- Upload goes from the browser straight to S3 with a presigned POST that fixes the key, content type and size limit (a setting; 2 GB until you decide). The server picks the key.
- Play: `GET /lessons/{id}/manifest` runs the same access check as reading a lesson, then signs a URL valid for 15 minutes. The player asks again when it expires.
- MP4 (H.264/AAC) and optional WebVTT captions. No transcoding. MediaConvert can be added later without moving files.
- New dependency: `boto3`. CloudFront signing uses botocore's `CloudFrontSigner`.

### Catalog
Query parameters on `GET /courses` (text, category, level, price, format, sort), answered by Postgres. Duration, language and rating filters wait until there is data for them.

### Certificates
Finishing a course with `certificate_included` issues one signed `Credential` with `credential_type="certificate"` and `badge_id="course:<id>"`, once per user and course, from the existing `course.completed` event. The existing verify page shows it.

## 4. Execution: parallel subagents

The main session coordinates and commits. Subagents build. All work in one tree on separate files, no worktrees.

```
Prep (main)
  -> Wave 1 backend:  A authoring | B media | C catalog + certificates
  -> verify -> commit
  -> Wave 2 frontend: D studio | E player | F catalog + certificates
  -> verify -> you approve screenshots -> commit
  -> Finish (main)
```

### Prep (main session only, before any agent)
1. Branch `phase-3` from `phase-1-2`.
2. Start services: `docker compose -f backend/docker-compose.yml up -d postgres redis minio`.
3. Record the baseline of every command in section 5, including known failures.
4. In `backend/tests/conftest.py`, read the test database name and port from env (same defaults). Parallel agents would otherwise create and drop the same database. CI maps Postgres to 5432 while the tests expect 5433, so set the port there.
5. Write the shared contract: backend schemas, `lib/contracts`, `lib/api/client.ts` functions, demo adapters in `lib/fixtures`. Both waves build against it.
6. Add `boto3`, the settings, the one Alembic migration (`lesson.video_key`, `lesson.captions_key`), a local bucket with CORS, and empty routers registered in `content/router.py`.

### Wave 1 (backend, 3 agents at once)

| Agent | Builds | Owns |
|---|---|---|
| A Authoring | Studio CRUD, syllabus save, publish, unpublish, audit | `content/routes/studio.py`, `content/services/authoring.py`, `tests/security/test_authoring.py` |
| B Media | Upload ticket, upload confirm, signed manifest (replaces 501) | `content/services/media.py`, `content/routes/media.py`, `content/services/lesson.py`, `tests/security/test_media_access.py` |
| C Catalog and certificates | List filters, certificate issue, `GET /me/certificates` | `content/repositories/course.py`, `content/services/course.py`, `content/routes/course.py` (B hands over the manifest route removal in Prep), `gamification/`, their tests |

### Wave 2 (frontend, 3 agents at once)

| Agent | Builds | Owns |
|---|---|---|
| D Studio | `/instructor`, `/instructor/courses/[id]` builder, upload with progress, publish; move `/admin/courses` to the same builder and remove the review screens | `app/(app)/instructor`, `app/(app)/admin/courses`, `components/instructor`, `components/admin/course*.tsx` |
| E Player | Real lesson text and video, captions, speed, resume; MP4 and HLS both play | `components/courses/{player-client,video-player,player-notes}.tsx`, `app/(app)/courses/[id]/learn`, `lib/courses` |
| F Catalog and certificates | Filters, course detail, `/certificates` | `app/(app)/courses` except `learn`, `app/(app)/certificates`, `components/courses` not owned by E |

### Rules for every agent
- Edit only your own folders. Report any change needed in shared files (`components/{ui,layout,shared}`, `app/globals.css`, `lib/api`, `lib/contracts`, `lib/fixtures`, `backend/platform_core`, migrations, dependencies) and the main session applies it.
- No commits, no `git stash`, no `pnpm build`, e2e or dev server.
- Backend agents test with their own database, e.g. `TEST_DB_NAME=zap_test_a uv run pytest tests/security/test_authoring.py -q`.
- UI follows `docs/design-system.md`.
- Each brief names the goal, owned files, the contract and the done check. A report lists files changed, test output, shared changes needed and anything left undone.

### Tools and skills

| Need | Use |
|---|---|
| Build agents | `general-purpose` subagents, one per row, sent in one message so they run together |
| Independent check | one fresh subagent per wave that did not write the code |
| UI | `frontend-design`, `impeccable`, `better-interface`; `break-ui` for long titles, empty syllabus and failed uploads |
| Screenshots | `scripts/screenshots.mjs` at 390, 768 and 1440px |
| Failures | `diagnosing-bugs` |
| Review | `ponytail-review` on each wave; `/security-review` for publishing, upload and playback |
| AWS and boto3 questions | current AWS documentation, not memory |

New scripts or skills only when two agents would repeat the same manual step.

## 5. Verification layer

A wave is committed only when **all** of this passes in the main session:

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
(cd backend && uv run ruff check . && uv run mypy . && uv run lint-imports && uv run pytest -q)
pnpm test:e2e        # after wave 2 and at Finish
```

- **Unit tests are the gate:** Vitest (`pnpm test`, 112 passing on 2026-12-26) and pytest.
- Each agent adds tests for its own logic after writing it (not test-first). Keep them small.
- Must be covered:

| Rule | Test shows |
|---|---|
| Publishing | Student and intern get 403; an empty or unfinished course is refused |
| Drafts are private | Unpublished course, lesson and video return 404 to learners |
| Paid video | Unpaid 403, granted gets a URL, revoked 403 again |
| Upload | Only staff get a ticket; wrong type or oversize is rejected |
| Progress survives edits | Re-saving a syllabus keeps lesson ids and progress |
| Certificates | Replayed completion issues one; course without certificate issues none |

- A failure goes back to the agent that owns the files, then the whole gate runs again. No test is skipped or deleted to pass.
- After the gate, the fresh subagent reviews the diff against this plan.

## 6. Finish
Manual backend run on port 3000: create, upload, publish, buy access by admin grant, watch, resume, complete, verify the certificate. Then e2e, `pnpm knip`, update `docs/routes.md` and `backend/FOUNDATION_STATUS.md`.

## 7. You need to provide (for production only)
The build and all tests run on MinIO, so none of this blocks the work: an AWS account and region; a private S3 bucket with CORS; a CloudFront distribution with origin access control; a CloudFront key pair; an IAM role or user limited to that bucket.

## 8. Risks
- Uploaded files are served as they are. A badly encoded or very large MP4 will play poorly on mobile data.
- A signed URL can be shared until it expires. There is no DRM.
- Unpublishing hides the course from enrolled learners too until it is published again. Progress is kept.
- Abandoned uploads stay in S3; add a lifecycle rule.
- The catalog is empty in backend mode until courses are authored.

## 9. Decisions

| # | Question | Decision |
|---|---|---|
| 1 | How is a course published? | Directly by any studio user, no review |
| 2 | Editing a published course | Unpublish first; no versioning |
| 3 | Video size and format limits | **Decide later.** Built as a setting, 2 GB and MP4 for now |
| 4 | When is a video lesson complete? | Unchanged: reported position reaches the duration |
