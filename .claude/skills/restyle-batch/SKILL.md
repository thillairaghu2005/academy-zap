---
name: restyle-batch
description: Checklist, file rules and report format for restyling one Phase 1 batch (B3-B8) from docs/plans/phase-1-2.md
---

# Restyle one batch

Read `docs/design-system.md` (it overrides any design skill) and your row in section 4 of
`docs/plans/phase-1-2.md`. Restyle existing pages only: no new features, pages or dependencies, no TDD.

## File rules

- Edit only the folders your row owns.
- Never edit `components/{ui,layout,shared,motion,viz,providers,seo,demo}`, `app/globals.css`,
  `src/styles/`, `lib/`, `backend/`, `package.json`. Report the change you need instead.
- Do not commit, stash, run `build`, `test:e2e` or start a dev server. One is already on port 3001.
- Other agents are editing other folders at the same time. Errors outside your files are not yours.

## Steps

1. Look first: `node scripts/screenshots.mjs <role> <outDir> <route>...`, then open the PNGs.
   Roles: guest, student, admin, author, super_admin, intern. Put `<outDir>` outside the repo.
2. Grep your folders for what tokens miss: gradients, `shadow-`, hex/rgb and palette colours,
   `text-[9|10|11|12px]`, `text-xs`, `text-primary` accents, `backdrop-blur`, tilts and glows.
3. Fix them. Flat, pale, roomy; short copy; 13px minimum text; buttons 44px high, 6px radius;
   red only for the logo. Status colours that carry meaning may stay if contrast is 4.5:1.
   Terminal and IDE stay dark; badges keep their colours.
4. Screenshot again. Check 390, 768 and 1440px: no overflow, contrast, focus rings, 44px targets,
   reduced motion.
5. `pnpm exec eslint <your folders>` and `pnpm typecheck`.

Do not change headings, labels or visible text that `e2e/` relies on.

## Report

- Files changed, one line each.
- Pages screenshotted, and any you could not reach and why.
- Shared changes needed: file, change, reason.
- New script or skill, only if another batch would repeat the same manual step.
- Anything left undone.
