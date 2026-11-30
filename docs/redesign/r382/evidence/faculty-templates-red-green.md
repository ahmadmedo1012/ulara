# Faculty-template regression — red → green (r382, owner review)

**Defect:** `GET /me/dashboard` resolves course name/code from
`courseByOffering`, built ONLY from the student's enrollments. The
exam-template leg also returns faculty-wide PUBLISHED templates whose
`offeringId` is not an enrolled offering. For those rows
`courseName`/`courseCode` became `null` where the pre-flatten nested
select returned the real course. (The r382 seed DB has zero exam rows —
byte-identical there could not have caught this.)

## Red (pre-fix, `TZ=UTC npx vitest run tests/modules/dashboard-faculty-templates.test.ts`)

```
FAIL tests/modules/dashboard-faculty-templates.test.ts >
  faculty templates keep their course identity; offering-less templates stay null
AssertionError: expected { id: 'tpl-fac', …(9) } to match object
  { courseName: 'الذكاء الاصطناعي', courseCode: 'AI101' }
Received courseName: null, courseCode: null
```

The enrolled-offering control (`tpl-enr` → SE301) passed throughout.

## Fix

One batched read for exactly the non-enrolled offeringIds that appear in
the returned templates (`prisma.courseOffering.findMany` with
`id IN missing`), merged into `courseByOffering` before the agenda rows
are mapped. Same fields the old nested select returned; scope unchanged:
the templates are already published + (enrolled OR faculty) scoped — only
label data is filled, no new visibility. Offering-less templates keep
`null` (nothing to resolve). Statement delta: +1 statement ONLY when a
faculty template needs the fill (17 otherwise, as measured).

## Green (post-fix)

```
TZ=UTC npx vitest run dashboard-faculty-templates + dashboard-fanout +
dashboard-logic + auth-sessions + r382-push-fanout + r380 matrix/inventory
→ 7 files, 149 tests passed
tsc backend 0 · zero-trace 0 · copy-lint 0 (386 files)
```

Commits: `8e66409b` (fix) + `ae37fb29` (Lighthouse retry scoping).
