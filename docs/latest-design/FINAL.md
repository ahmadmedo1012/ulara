# LATEST-DESIGN-FINAL

Marker: `LATEST-DESIGN-FINAL`. Branch: `latest-design` → `main` (PR opened, not merged).
Head at writing: `a69c4e0b` (the FINAL commit adds only this file + the PR record).

## What this branch is

Every installed skill in `.agents/skills` was applied, one by one, to the real project surfaces:
**82 skills, 0 skipped, 0 unchecked rows**. The durable memory is `docs/latest-design/QUEUE.md`
(82 × `[x]`, each row = scope · commit SHA · evidence) and one record per skill under
`docs/latest-design/skills/` (82 files). Skills whose proposed *look* conflicts with the identity
keep their method; the conflict is recorded in the skill file with the exact rule cited.

Authority order used throughout (`docs/latest-design/AUTHORITY.md`): repo gates + `AGENTS.md` +
tokens → `DESIGN.md` identity → the skills. Design-law additions and pixel impacts are recorded in
`DESIGN-ADDENDUM.md` / `PIXEL-IMPACT.md`, never written into the shared `DESIGN.md` or baselines.

## Per-batch summary

| batch | skills | record commit | what actually changed |
|---|---|---|---|
| B1 foundations | 15 | `9af20861` | `font-synthesis:none` on the root (Arabic weights are drawn, not faked); `.btn` gains `touch-action:manipulation`; all other seats verified, style packs blocked by identity |
| B2 motion | 27 | `83a4a9af` | `PlanPlate` reserves 760×740 before its SVG lands (the one CLS finding); motion standards/gesture/performance audited against real seats |
| B3 scroll + transitions | 12 | `5acb7fd4` | GSAP/Lenis/timeline skills applied as method + code review of the CSS scroll engine; zero packages added (bundle law); native `animation-timeline` already in use |
| B4 React/web | 4 | `5acb7fd4` | React/bundle/composition/copy audits; no defect; no JS added |
| B5 mobile | 6 | `4731c629` | Card gets `borderCurve:"continuous"` (OS squircle); per-row `Intl.DateTimeFormat` hoisted behind a lazy cache in `app/student/schedule.tsx`; @expo/ui + shadow migration recorded as blocked (lockfile freeze / design-law test) |
| B6 repo skills | 18 | `5f7792d0` | repo-skill sweep (oil-ui, ui-ux-pro-max, better-*, repo ops…); 3 fixed + 1 accepted in the ranked report; zero ceilings/baselines touched |

Skill inventory note: the first pass found 76 skills; the Expo/React-Native pack landed later and B5
was opened and applied (`expo-native-ui`, `expo-ui`, `expo-overview`, `expo-web-to-native`,
`react-native-skills`, `react-native-best-practices`). Total is now **82**.

## Instruments (measured on this branch, after rebase on `origin/main` `18e03ee3`)

- `tsc` ✓ · frontend `vitest` **3149 passed** ✓ · `eslint` ✓ · Playwright e2e (hermetic) ✓
- design gates: tokens drift, icons, motion tokens, CSP hash, parity export, colors `--strict`,
  raw-css `--strict` — all ✓ ; stylelint/CSS ratchet ✓ ; logo gate ✓ ; size gate GREEN ✓
- axe a11y: **0 serious/critical across 24 cells**, 0 above the ratchet floor ✓
- mobile: `tsc` ✓ · jest **2293 passed / 88 suites** ✓ · `contract-check` ✓
- bundle gate: **RED, inherited from `main`, not from this branch.** Measured proof: a clean
  `origin/main` worktree builds the same two failures — total 928.2 KB gz > 878 and entry 125.3 KB >
  92. This branch builds 928.0 KB (0.2 KB *lower*). Raising a ceiling is forbidden here and owned by
  the integrator; the branch does not touch frontend JS or the gate.
- WebKit is absent on this box → reported as RESIDUAL, never faked.

## Law conflicts recorded (method applied, look not adopted)

identity/style packs and `@expo/ui`/GSAP/Tailwind-style installs: `AUTHORITY.md` + the per-skill
files. Highlights: locked style packs (sheleg/taste/oil) → method only; legacy RN shadow → pinned by
`apps/mobile/src/test/design-law.test.ts` (stale-allow rule); `@expo/ui` → lockfile freeze + native
rebuild; view transitions → declined with the branch’s own measured evidence (r393).

## Merge-tree against the other open branches

Computed with `git merge-tree --write-tree HEAD <branch>`:

- `web/appearance-total` (`085ee513`): ONE conflict, `frontend/src/components/landing/plates/PlanPlate.tsx`
  — a convergent fix: both branches add the same intrinsic `width={760} height={740}` pair (ours with
  a longer comment). Resolution = take either side / union the comment; no behavioural divergence.
- `app/world-class` (`891b9547`): CLEAN (tree written, rc 0).
- `style/r394-flow`, `design/r395-product-surfaces`: do not exist on the remote (no merge needed).

Do not merge until the owner approves — merge order is the owner's.

## Pointers

- Queue: `docs/latest-design/QUEUE.md` (82/82 `[x]`, no empty checkbox).
- Authority: `docs/latest-design/AUTHORITY.md`.
- Pixel impact: `docs/latest-design/PIXEL-IMPACT.md`.
- Law additions: `docs/latest-design/DESIGN-ADDENDUM.md`.
- Skill records: `docs/latest-design/skills/*.md` (82 files).
- PR: **https://github.com/ahmadmedo1012/ulara/pull/102** (`latest-design → main`, ready, not merged).
