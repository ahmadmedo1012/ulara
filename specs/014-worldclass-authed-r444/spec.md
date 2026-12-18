# Feature Specification: World-Class Authenticated Experience (r444)

**Feature Branch**: `014-worldclass-authed-r444`
**Created**: 2026-12-18
**Status**: Active
**Input**: Owner mandate: "make the appearance world-class by every measure —
professional, smooth, motion/patterns/effects all world-class and smooth" +
continue improvement of all aspects without stopping. Public routes are already
audited (r442–r443); the AUTHENTICATED shells (student/teacher/admin/quality/
owner) are the unverified surface — every r442/r443 "Not verified" line names them.

## User Scenarios & Testing

### User Story 1 — Authenticated shells pass the measured world-class bar (Priority: P1)

A student, teacher, admin, quality officer, or owner signs in and every role
workspace renders with zero axe violations, zero horizontal overflow, zero
sub-44px tap targets, zero body-text contrast misses, and zero console errors
— at 390×844 and 1440×900, light and dark, measured with the repo's own tools
(atom-bench --axe, motion-probe) on the mock-transport SPA.

**Why this priority**: The public surface is proven; the authed surface is the
largest unverified block in the product and the owner's mandate covers "every
aspect". A defect here hits daily users, not first impressions.

**Independent Test**: `atom-bench --url <route> --role <ROLE>` per role exits 0
(no hard-law break) and axe reports 0 serious/critical; screenshots viewed.

**Acceptance Scenarios**:
1. Given the dev server + mock transport, When each role's primary routes are
   benched at both viewports and both themes, Then exit code 0 everywhere.
2. Given any defect found, When it is cured at its root, Then the same bench
   re-runs green and no gate is weakened to achieve it.
3. Given motion on authed dashboards, When probed under 4× CPU throttle,
   Then frame health matches the landing's measured bar (or the residual is
   documented with a measured reason).

### User Story 2 — Every wave lands green and is recorded (Priority: P2)

Each fix wave runs its affected gates (typecheck, lint, stylelint, colors,
raw-css, motion-tokens, life, tokens, vitest targeted), commits with a measured
reason, and is recorded in STATE.md — per repo law.

**Independent Test**: gate outputs in-session; STATE.md section appended.

## Functional Requirements

- FR-1: Audit matrix = roles {STUDENT, TEACHER, ADMIN, QUALITY, OWNER} × routes
  (each role's primary workspace pages) × viewports {390×844, 1440×900} × themes
  {light, dark}, using atom-bench (hard laws: overflow, 44px hit, 4.5:1 body
  contrast) + axe.
- FR-2: Motion runtime probe (scripts/audit/motion-probe.mjs) on authed
  dashboards under normal + reduced-motion; 0 layout-prop animations,
  0 off-vocabulary durations.
- FR-3: Console-error census on the same matrix (0 app errors; browser network
  lines classified, not counted as app errors).
- FR-4: Every defect cured at root (source, not symptom); regression coverage
  added where a gate can pin it; no fabricated data states.
- FR-5: Gates re-run after each wave; numbers reported from runs, not prose.

## Out of Scope

- Owner-only items (token rotation, secret scanning, real-phone test,
  Apple/Google accounts, FCM/APNs) — isolated, listed, never invented.
- Public routes (already audited green in r442/r443; re-audit only if a wave
  touches shared sheets).
- Backend behavior changes (this round is appearance/runtime of the SPA).
