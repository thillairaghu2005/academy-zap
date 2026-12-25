# Plan: Phase 1 restyle and Phase 2 foundation (roles and auth)

Updated 2026-12-25. B0-B2 and F1-F6 are committed on `phase-1-2`. **B3-B8 remain**, built by parallel subagents (section 2).

## 1. Current state

- **Done:** shared design (B0), auth screens (B2), public pages (B1), and all of Phase 2 (F1-F6, section 3, kept as reference).
- **Left:** B3-B8 (section 4). Those pages still use the old style in places.
- **Waiting on you:** Google and GitHub OAuth apps and secrets. Sign-in buttons stay disabled until then.

**Fixed decisions:** Google and GitHub login; nothing paid is reachable without payment; no organizations; no Supabase.

## 2. How the rest is built

The main session coordinates. Subagents build, several at once.

```
Prep (main) -> Wave 1: B3 | B4a | B4b | B4c -> check -> you approve
            -> Wave 2: B5 | B6 | B7 | B8    -> check -> you approve
            -> Cleanup (main)
```

| Stage | Who | Does |
|---|---|---|
| Prep | main session | Makes the screenshot script and skill below, records a lint/typecheck/test/build/e2e baseline, starts one dev server |
| Build | one subagent per batch, up to 4 at once | Restyles its own folders, screenshots its pages, reports shared changes it needs; no commits |
| Shared fixes | main session | Applies those requests after the wave's agents finish |
| Check | main session, then one fresh subagent | lint, typecheck, test, build, e2e; the subagent reviews screenshots and diff against `docs/design-system.md` |
| Fix | the batch's subagent | Fixes what the check found, then the check runs again |
| Commit | main session | One commit per batch, then you approve the wave |

- All agents work in the same tree on separate files (section 4). No worktrees.
- Only the main session edits `components/{ui,layout,shared,motion,viz,providers,seo,demo}`, `app/globals.css`, `src/styles/`, `lib/`, `backend/` and dependencies.
- Only the main session runs `build`, `e2e` and the dev server: they share `.next` and the ports.
- A batch that fails its check does not hold back the others.
- No test-driven development and no mutation testing. Existing code may be rebuilt when that is cleaner than repairing it.

### Skills and tools

**Made during Prep**, because every batch needs them:

- `scripts/screenshots.mjs` (Playwright, already installed): takes routes and a demo role, saves 390, 768 and 1440px shots, and lists text under 13px, gradients and shadows.
- `.claude/skills/restyle-batch/SKILL.md`: the batch checklist, file rules and report format. Each build agent follows it.

**Used when needed:**

| Need | Use |
|---|---|
| Design | `frontend-design`, `impeccable`, `better-interface`, `break-ui`; `docs/design-system.md` overrides them |
| Motion | `animate`, `emil-design-eng` |
| Failures | `diagnosing-bugs` |
| Review | `ponytail-review` on each diff; `/security-review` if a diff touches auth or paid access |

**Making more:** an agent first checks for an existing script or skill. It makes a new one only when the same manual step would be repeated by another batch, and reports it. Scripts go in `scripts/`, skills in `.claude/skills/`; the main session commits them. New dependencies need your approval.

## 3. Phase 2: roles and auth

### Role matrix

| Capability | super_admin | admin | author | intern | student | guest |
|---|---|---|---|---|---|---|
| Marketing pages and catalog lists | yes | yes | yes | yes | yes | yes |
| Paid content without paying (preview and review) | yes | yes | yes | no | no | no |
| Paid content after payment, free content, checkout | yes | yes | yes | yes | yes | no |
| Studio (`/instructor`) | yes | yes | yes | no | no | no |
| Admin pages, audit, analytics, seasons, reviews | yes | yes | no | no | no | no |
| Manage student, intern, author accounts | yes | yes | no | no | no | no |
| Manage admin and super_admin, leaderboard rebuild | yes | no | no | no | no | no |
| Internship workspace (**not built yet**) | yes | yes | no | yes | no | no |

- Authoring, publishing and internship have no backend routes today. Their guards are added with those routes, including "no publishing your own submission".
- Intern and student are identical in this phase. They diverge when the internship pages exist.
- No permission tables, no learner-role set and no new route map for now.

### F1. Cleanup, roles and data
- **Supabase:** delete `lib/{client,server,middleware}.ts` (nothing imports them), both `@supabase` packages and the registry line in `components.json`. Update the lockfile.
- **Organizations:** remove `org_id`, the `Org` model, `org_admin` and every org filter (auth, content, assessments, judge, labs, gamification, audit, rate limiting). One migration drops the columns. XP ledger hashes and credential signatures do not include `org_id`.
- `core/rbac.py`: five roles, `ADMIN_ROLES = {ADMIN, SUPER_ADMIN}`.
- Update the model default, registration (`student`), `deps.py` aliases, `admin/routes/{analytics,leaderboards,audit,reviews}.py` and the tests.
- One Alembic migration on the current single head:
  - Map `user` to `student`, `instructor` to `author`, `platform_ops` to `super_admin`.
  - Map `org_admin` to `admin`.
  - **Abort if any row has a non-null `org_id`**, because removing scoping would expose org-only content and make org admins global.
  - Add a CHECK constraint on `user.role`, in the migration and in the model (tests use `create_all`).
  - Lowercase emails, and abort on duplicates.
- Delete the org-boundary tests.

*Accept:* `alembic upgrade head` works on an empty database and on one seeded with old roles. Security tests pass for each role. A search finds no `supabase` or `org_id` outside old migrations and this plan.

### F2. Tokens and hardening

| Token | Lifetime | Storage | Revocation |
|---|---|---|---|
| Access | 15 min | JS memory, Bearer header | session denylist |
| Refresh | 7 days, renewed on use | httpOnly, SameSite=strict cookie, Secure in production | rotated on use; reuse revokes the session |

- Add a `sid` claim to both tokens. Every decode, including WebSocket auth, checks it. A denied `sid` is kept for the full refresh lifetime.
- **Refresh order matters.** Today `decode_token` rejects a used token before reuse can be detected. Verify the signature, check `sid`, then `SET denylist:{jti} NX EX`. If the key already exists, deny the `sid`.
- Add `navigator.locks` around refresh in `lib/api/client.ts` in the same change. Without it, two tabs revoke their own session.
- Logout works from the refresh cookie alone.
- Lowercase emails, cap the login password length, run argon2 in a thread, rehash with `verify_and_update`, and verify a dummy hash for unknown emails.
- Reject a `SECRET_KEY` starting with `change-me`. The `.env.example` value passes today, so local `.env` files copied from it need a real key.
- **Rate limits:**
  - Refresh shares the 5-per-minute auth limit (`routes/auth.py:57`), and every page reload refreshes. Give it its own higher limit.
  - The proxy forwards the browser's `X-Forwarded-For`, which the limiter is believed to trust (confirm after install). Set it in the proxy.
  - The backend may be publicly reachable, so also limit login **per email**.
- Register still returns 409 for a taken email. Hiding that needs email verification.

*Accept:* tests cover reuse revoking the session, concurrent refresh giving one success, logout with an expired access token, email case, the per-email limit and the placeholder secret.

### F3. Google and GitHub login
- Authorization code flow with `state` and PKCE, state kept in a short-lived httpOnly, SameSite=lax cookie. Start and callback go through the frontend proxy, which must pass redirects and cookies through unchanged.
- New `oauth_account` table: provider, provider user ID (unique together), user ID. `hashed_password` becomes nullable, and users get `email_verified`.
- Accept only a provider-verified email (GitHub: the primary verified one).
- Same email as an existing password account: link it, but **clear the old password and end its sessions** if that email was never verified. Otherwise someone could register a victim's email first and keep access.
- Success issues the same access and refresh tokens. New accounts are `student`.
- Client IDs and secrets live in backend env only. The Google and GitHub OAuth apps and their secrets will be provided in a later phase. F3 is built and tested against a faked provider, and each button stays disabled until its secrets are set. Real sign-in is verified when they arrive.

*Accept:* tests cover new user, returning user, linking, unverified provider email, wrong `state`, and the pre-registration takeover case.

### F4. Paid access foundation
- One server-side check, `has_access(user, item)`, used by enrollment, lessons, progress, assessments, lab sessions and code submissions. It is checked on every request, so a refund removes access immediately.
- Reuse the `Entitlement` table (`active`, `order_id`); add `expires_at` for subscriptions. It is the only record of who has paid for what.
- Access rules: staff (super_admin, admin, author) always; free items (course price 0, or lab/problem marked `is_free`) for any signed-in user; courses need their own entitlement; other labs and problems need any active paid entitlement. Anything else is denied.
- One `grant` and `revoke` service. Until payments exist, only an admin calls it (`POST` / `DELETE /admin/users/{id}/entitlements`, audited). In Phase 4 the signature-verified payment webhook calls the same service; the browser can never grant access.
- Checkout, gateways, webhooks and invoices stay Phase 4 (still 501).

*Accept:* for each gated route, an unpaid user gets 403, a granted user gets through, and a revoked or expired one gets 403 again. A user cannot grant themselves anything.

### F5. Users, bootstrap, guest lockdown
- `GET /admin/users` (search, role filter, paging).
- `PATCH /admin/users/{id}` for `role` and `is_active`:
  - No self-changes.
  - An admin may act only if **both** the current and the new role are student, intern or author.
  - Every change is written to the audit log.
- Bootstrap: `python -m platform_core.core.bootstrap_superadmin` prompts with `getpass` and is safe to re-run. It applies the normal email and password rules and seeds no password.
- Require login on `GET /courses/{id}`, `/labs/{id}` and `/problems/{id}`. Lessons are already guarded.
- In list responses, blank the problem statement, constraints and starter code, and the lab hints.
- Add a backend CI job with Postgres 16 and Redis services. CI runs only the frontend today.

*Accept:* a guest gets 401 on every detail and lesson route, and lists return 200 with no content fields. An admin cannot touch an admin or super_admin. Bootstrap works on a fresh database.

### F6. Frontend wiring
- Enable the Google and GitHub buttons in backend mode, only for providers with secrets set (always disabled in demo mode).
- Show a locked state with a link to pricing when the API answers 403 for unpaid content.
- **Role names:**
  - `lib/contracts/{session,discussions}.ts` and `lib/api/contracts.ts`.
  - `session-provider.tsx` (`createUser`, `isAdmin`, `isInstructor`).
  - Seed users (add an intern) and `seed/admin.ts`.
  - Fixture engines `admin.ts` and `support.ts` (several `=== "admin"` checks exclude super_admin).
  - `status-badges.tsx`, `users-client.tsx`, `user-menu.tsx` and `client.test.ts`.
- Bump the demo storage keys so saved sessions with old roles are dropped.
- `AuthGuard`: remove the course, lab and learning-path detail exceptions. The existing admin and studio "no access" states are reused.
- **Server pages that would now get 401:**
  - Course detail, lab detail and judge contest fetch on the server without a token. In backend mode, load on the client instead.
  - Judge detail imports fixtures directly, so real IDs 404. Switch it to the facade and fix the `/problems` path.
- There are two flags. `NEXT_PUBLIC_AUTH_MODE` controls auth and courses, and `NEXT_PUBLIC_DEMO_MODE` controls labs and judge. A backend run needs `backend` and not `true`.
- Require an explicit auth mode in production and set it in CI. An existing deployment must set it too.
- Remove detail URLs from `sitemap.ts`.
- The 34 guest course-page tests in `e2e/responsive.spec.ts` must sign in first.
- Skip `proxy.ts` middleware. The refresh cookie is path-scoped, and the API is the security boundary.

*Accept:* demo-mode e2e covers guest redirect, each role's allowed and blocked pages, and register. A manual backend run on port 3000 covers login, reload, two tabs and logout.

## 4. Phase 1: restyle batches

Existing pages only. Page folders are under `app/(app)/`, component folders under `components/`.

| Batch | Scope | Owns (nobody else edits) | Status |
|---|---|---|---|
| B0 Shared | Tokens, fonts, shared components, navbar, footer | | done |
| B2 Auth | Login, register, prompt dialog | | done |
| B1 Public | Home, catalogs, detail, pricing, FAQ, legal | | done |
| B3 Learner home | Dashboard, saved, rank, badges | pages `dashboard`, `saved`, `rank`; `dashboard`, `gamification` (not B6's files) | wave 1 |
| B4a Courses | Course player, learning paths | pages `courses`, `learning-paths`; `courses`, `learning` | wave 1 |
| B4b Labs and judge | Labs, judge, IDE | pages `labs`, `judge`; `lab`, `ide`, `judge` (not B4c's files) | wave 1 |
| B4c Practice | Assessments, challenges, interviews | pages `assessments`, `challenges`, `interviews`; `assessments`, `judge/challenge*.tsx` | wave 1 |
| B5 Account | Cart, checkout, billing, profile, support (no team plan) | pages `cart`, `checkout`, `profile`, `support`; `commerce`, `profile`, `support` | wave 2 |
| B6 Community | Guilds, mentors | pages `guilds`, `mentors`; `gamification/{guild-*,mentorship-flow}.tsx` | wave 2 |
| B7 Studio | `/instructor` | pages `instructor`; `instructor` | wave 2 |
| B8 Admin | Admin pages, users screen on the real endpoints | pages `admin`; `admin` | wave 2 |

**Cleanup** (main session, after wave 2): delete unused decorative `ui` components, run `pnpm knip` and the full checks.

**Each batch:**
- Fix only what tokens miss: hardcoded gradients, shadows, colours, `text-[10px]`-style sizes and `text-primary` accents.
- lint, typecheck, test, build and e2e pass.
- No unapproved gradients, glows, large shadows or text under 13px.
- Screenshots at 390, 768 and 1440px. Check contrast, focus rings, 44px targets and reduced motion.
- One commit per batch. **You approve each wave before the next starts.**

**References** (ideas only, not visually checked; `design-system.md` wins):
[GOV.UK password input](https://design-system.service.gov.uk/components/password-input), [GOV.UK task list](https://design-system.service.gov.uk/components/task-list/), [Carbon data table](https://carbondesignsystem.com/components/data-table/usage/).

## 5. Risks
- Unfinished pages look mixed until their batch lands.
- There are no visual tests, so screenshots and your approval are the check.
- The role migration cannot be cleanly reversed. Back up first.
- Demo mode ships passwords and fixtures to the browser, so guest and payment restrictions are not real there. Learning paths and mentors have no backend, so theirs are UI-only in any mode.
- Dropping `org_id` cannot be undone without a backup.
- Login-only detail pages lose search indexing.

## 6. Decisions (confirmed)

| # | Question | Decision |
|---|---|---|
| 1 | Can guests open course, path, lab or problem detail? | No, lists only. A public outline without content would keep search traffic. |
| 2 | Can a signed-in, unpaid user read preview lessons? | Yes. |
| 3 | How are labs and problems paid for, since they have no price? | Any active purchase unlocks them; some can be marked free. |
| 4 | Do interns pay like students? | Yes; an admin can grant access for free. |
| 5 | Extra `routes.md` roles (reviewer, mentor, support, finance)? | Dropped; admin covers them. |
| 6 | Phone OTP, password reset, email verification? | Later. |
| 7 | How do authors, interns and admins get accounts? | Sign up, then get promoted. |
| 8 | A 7-day refresh that renews on use never expires for active users. OK? | Yes. |
| 9 | Areas the design doc doesn't cover? | Restyle the shell; terminal and IDE stay dark; badges keep colours. |
