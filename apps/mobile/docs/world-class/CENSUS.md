# CENSUS — screen-group gap ranking (A0 baseline)

**Date**: 2026-12-06 · **Baseline commit**: `origin/main @ 29c8f9e` · **Route census**: 147 files = 134 screens + 13 layouts (cross-checked against B0-INVENTORY "134" and a11y nets "133 routes + not-found").

## 1. Route inventory by group

| Group | Screens | Notes |
|---|---|---|
| student | 30 (+2 layouts) | richest group; tabs: dashboard/courses/ai/alerts/profile + 17 top-level + dynamic (courses/[offeringId], lectures/[lectureId], online-exams/[templateId]) |
| institution | 20 (+1 layout) | r353 workspace; 7 dynamic detail routes |
| teacher | 19 (+2 layouts) | tabs + 12 top-level + 2 dynamic |
| owner | 14 (+2 layouts) | tabs + 8 top-level + institutions/[slug] |
| shared top-level | 14 | index, search, settings, community, achievements, campus, help, about, contact, +not-found, dev-gallery (dev-guarded), document/[filename], legal/[doc], (modals)/report |
| admin | 12 (+2 layouts) | tabs + 6 top-level + permissions/[id] |
| quality | 8 (+2 layouts) | THIN group; tabs + professors/alerts/exam-moderation |
| auth | 5 (+1 layout) | index/login/register/forgot/reset |
| colleges | 3 | index/[id]/leaderboard |
| training | 3 | index/[slug]/[slug]/lesson/[lessonId] |
| vision | 2 | index/[slug] |
| competitions | 2 | index/[id] |
| singles | 4 | onboarding, select-institution, (+1 legal counted in shared) |

## 2. Gap ranking (static analysis, evidence-based)

Ranking combines: not touched by recent main-lane work (log through `29c8f9e`), thin route coverage, missing hero/PTR/list-consolidation evidence, doc-vs-code staleness. Capture-based scores land after run artifacts are reviewed (A0-04/07).

| Rank | Group | Gap score | Evidence |
|---|---|---|---|
| 1 | quality | HIGH | 8 screens, zero named commits in last 60 app commits; no PTR; thin states |
| 2 | auth forms (5 screens) | HIGH | autofill/textContentType audit not yet proven by net (A3); OTP hints to verify |
| 3 | owner | HIGH | realtime/users/content lists not in recent cursor-page work; hero undefined |
| 4 | admin | MED-HIGH | bulk-import/invites lists outside recent net waves; no role hero |
| 5 | shared/public | MED | search/community/achievements lists not in recent sweeps; colleges/training/competitions thin |
| 6 | institution | MED | richest workspace; r363 facility filter not consumed (documented); 8 institutional screens already FlashList |
| 7 | teacher | MED | attendance/grades already FlashList; hero undefined; messages cursor done on main |
| 8 | student | MED-LOW | most-tuned group (alerts PTR, cursor paging, calendar fit); hero still to spec (A4) |

## 3. Instrumented baselines (pending → recorded in PHASES.md)

- Capture matrix (quick: pixel_5 + pixel_tablet, light/dark, font 1.0/2.0, portrait/landscape, 5 roles): run `47545940771` — artifacts pending at census write time; sheets review logged in PHASES.md when landed.
- Cold start: `cold-start-<device>.txt` from the same run (instrument exists in `capture-device.sh`).
- QA APK bytes + summary: run `47545945236`. Unsigned IPA: run `47545949287`.
- JS bundle bytes: `mobile.yml` export gate output (≤ 8 MB law) + `analyze-bundle.mjs` attribution.
- CI minutes: per-workflow readout recorded in PHASES.md A0 table.

## 4. Census refresh protocol

CENSUS v2 (A15-01) re-runs the same table from the `full` matrix and adds per-group before/after capture evidence and reviewer scores. Static rows above are the baseline anchor.
