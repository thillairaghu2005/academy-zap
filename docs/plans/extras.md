# Plan: the extras (everything except engagement, payments and labs)

Written 2026-12-29 on `phase-extras`, from `phase-7`. Page details are in `docs/routes.md`.

## Waves

| Wave | Slices |
|---|---|
| 1 | Accounts (reset, verify, onboarding, settings, export, delete); learner pages (my learning, saved, notes, calendar, search); learning paths and curriculum on the real backend |
| 2 | Public pages (about, contact, refunds); course features (quiz lessons and builder, ratings, lesson Q&A, transcripts and chapters); short-answer and code grading |
| 3 | Mentors, challenges and interviews on the real backend; site pages, media library, blog, help, SEO |
| 4 | Admin analytics, roles, integrations, flags, internship reports, log in as user; judge contests and more languages |

## Rules

- As in `phases-5-7.md`: agents own separate files, a wave is committed when every check passes, demo mode keeps working, nothing is pushed.
- No email is sent (engagement comes later). Reset and verify links are written to the server log outside production; staff can already copy a set-password link.
- Left out until provided: AI tutor (needs an API key and costs money), phone OTP (needs an SMS provider).
- Never invent business facts. Company name, address, support email and refund window show as "to be provided".

Baseline 2026-12-29: 111 frontend and 362 backend tests pass; lint, typecheck, ruff, mypy, lint-imports pass.
