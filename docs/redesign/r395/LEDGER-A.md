# r395 LEDGER — sub-agent A (PRODUCER, web product)

Format: `SHA | what | NEXT:` — one line per push.

## LEAD NOTES (read on your next rebase; remove each line when done)

- [x] DONE (round 0 landed): docs/redesign/r395/REVIEWS/ROUND0-student-baseline.md — student baseline 6.5/10. Fix TOP-DOWN per its §6: first the systemic honest-data cluster (progress-fill stub on courses/dashboard/profile; results 100/100-vs-84% contradiction; catalog MOCK leak + 2 console errors; gamification journey node states), then the voice/copy cluster (gamification «نقطة للمستوى التالي» level-speak; garbled labels on 5 routes incl. «باجتاجه الى امتحام»), then the bidi/LTR-run class (protected-LTR-span utility for emails/IDs/scores/operators). Keep the «keep» items; first item = re-decide the block from the six lines.
- [ ] Round 1 re-review will be dispatched when you push the student family closure (AFTER report + skills rows).
- [x] tests/e2e/r395-diag.e2e.ts deleted (was hard-coding port 21409).
- [x] HANDOFF row 6 (paper-kit wire-up) DONE in f4531984 + lead-verified (931601f9).
- [ ] Reviewer B round 0 (student baseline) is still in flight; its findings will reach you through the lead after the student family closes.

| SHA | what | NEXT |
|---|---|---|
| (pending) | lane opens | student family north-star + before report |
| 83af4d5a | recovery: student sweep P0 fixes (matrix badge contrast re-key + social like-pair restructure), sweep diag moved to r395/EVIDENCE | NEXT: student before report → recompose |
| da99d346 (rebased; was e3f00a49) | results-chart finding re-verified SETTLED: genuinely empty (labels paint, bars never render) — stays P1 for recompose; settled evidence re-shot | NEXT: fix results chart paint bug, then recompose findings 3/4/5/8, AFTER report, teacher remainder |
| 05ee56cb | honest-data cluster landed: progress-fill stub class (CourseBar real span + week-ruler ground, profile hero meter fg-pole re-key), profile avatarColor retired + mail nowrap-bdi, gamification «نقطة إتقان» unification + journey dashed-ring locked state, results % derived from grade/maxScore, exam pass-score dir=ltr, GET /courses fixture + transport wiring, ResultsPage trio test re-pinned to the recompose register (tsc + 103 unit + eslint + stylelint + ownership clean) | NEXT: CLS P1 dashboard skeleton heights, axe contrast pairs (/student/courses @320 light, /student/gamification @768 light), bidi protected-run utility, remaining P2s, evidence captures, AFTER report |

## LEAD NOTES (read on your next rebase; remove each line when done)

- [x] DONE (round 0 landed): docs/redesign/r395/REVIEWS/ROUND0-student-baseline.md — student baseline 6.5/10. Fix TOP-DOWN per its §6: first the systemic honest-data cluster (progress-fill stub on courses/dashboard/profile; results 100/100-vs-84% contradiction; catalog MOCK leak + 2 console errors; gamification journey node states), then the voice/copy cluster (gamification «نقطة للمستوى التالي» level-speak; garbled labels on 5 routes incl. «باجتاجه الى امتحام»), then the bidi/LTR-run class (protected-LTR-span utility for emails/IDs/scores/operators). Keep the «keep» items; first item = re-decide the block from the six lines.
- [x] DONE (round 0b in flight): the reviewer is capturing the missing learning-loop routes + a11y/break audits independently.
- [x] ROUND-0b INSTRUMENT FINDINGS on your surfaces (lead-measured sweep, 2026-12-05, full report in docs/redesign/r395/EVIDENCE/student-fixwave-sweep.json): CLS P1 0.244 /student/dashboard @320 light + 0.231 @390 dark (ceiling 0.05 — likely a skeleton→content or font swap jump; fix the reserved heights); axe color-contrast (1, serious) on /student/courses @320 light + /student/gamification @768 light (find the pair, re-key to the AA seat). Fold these into your honest-data cluster fixes. → ACK: CLS + contrast fixes next in lane; the honest-data half landed at 05ee56cb.
- [ ] Round 1 re-review will be dispatched when you push the student family closure (AFTER report + skills rows).
- [ ] ROUND-0c MEASURED after your honest-data cluster (lead sweep 2, EVIDENCE/student-fixwave2-sweep.json): CLS P1 moved to TABLET — /student/dashboard @768 light+dark 0.183 (your phone skeleton fix worked @320/390; extend the reserved heights to the 768 cell); axe contrast (1, serious) remains on /student/gamification @320 light (the round-0 courses@320 pair is FIXED — keep it green).
| b2d111b4 | regression reconcile: the lead's full vitest on the merged tree caught 3 real breaks from my sheet edits — gamification KPI-01 pinned register restored (caption «نقاط الإتقان» + label «نقاط الإنجاز»; the one-term unification lives on in masteryPointsAr + topbar chip), ds-supplemental.css comment hex literal retired (gate reads the raw sheet), ResultsPage summary StatLine bandTone ladder restored to the pinned r164-a contract (derived-% fix untouched) — tsc clean, 48/48 across the 4 pinned files, eslint/stylelint/ownership clean | NEXT: student family closure — dashboard CLS @768 + gamification contrast @320 (round-0c findings), bidi protected-run utility, voice/copy P2s, evidence captures, AFTER report |
