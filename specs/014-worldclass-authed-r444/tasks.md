# Tasks: World-Class Authenticated Experience (r444)

**Input**: `specs/014-worldclass-authed-r444/plan.md` + `spec.md`

## Format: `[ID] [P?] [Story] Description`

- **T001 [P]** Baseline gates at HEAD: `npm run typecheck`, direct eslint,
  stylelint, `check:colors --strict`, `check:raw-css --strict`,
  `check:motion-tokens`, `check:life`, `tokens:check`. Output recorded.
- **T002 [P] [US1]** Own dev server: vite on port 5318 `--strictPort`,
  background; verify it serves before any probe.
- **T003 [US1]** Student matrix: `atom-bench --role STUDENT` on dashboard,
  courses, library, exams, schedule × 390×844 + 1440×900 × light/dark `--axe`.
- **T004 [US1]** Teacher matrix: teacher home, courses roster, attendance,
  grading × both viewports × both themes `--axe`.
- **T005 [US1]** Admin matrix: admin dashboard, students, users, papers,
  reports × both viewports × both themes `--axe`.
- **T006 [US1]** Quality matrix: quality dashboard + moderation × both themes.
- **T007 [US1]** Owner matrix: owner dashboard, users, activity × both themes.
- **T008 [US1]** Motion runtime: `motion-probe` on student + teacher dashboards,
  normal, `--rm`, and 4× CPU throttle; 0 layout-prop, 0 off-vocabulary.
- **T009 [US2] [P]** Cure waves: one commit per measured defect set (root fix,
  token-respecting), each with its own gate re-run and before/after proof.
- **T010 [US2]** Record: STATE.md r444 section with measured numbers; push per
  repo convention; owner-only list restated.

## Execution Order

T001 ∥ T002 → T003–T007 (matrix; parallel-safe, read-only) → T008 →
T009 per defect → T010 close.

## Verification

Every task's "done" is a command whose output is shown in-session. No task
closes on prose. Hard laws from atom-bench (exit 1 on overflow / sub-44px hit /
sub-4.5:1 body text) and axe serious/critical = 0 are the pass bar.
