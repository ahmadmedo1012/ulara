# r390 LEDGER — sub-agent B (reviewer)

One line per push. Format: `date · commit · what · NEXT: …`

2026-12-04 · round 0 baseline: reviewed pre-r390 home `/` (8/10) + teacher dashboard
(7/10) + 2 UX walks; 12 defect rows B0-1…B0-12 in HANDOFF «Defects from B (round 0)»;
reviews in `REVIEWS/BASELINE-{home,teacher-dashboard,ux-walks}.md`, measured crops in
`EVIDENCE/B-round0/` (isolated stack: PG 5439 / API :4001 / vite :5392).
NEXT: await A's + lead's r390 output; re-walk the same two paths and re-score against
this baseline (fix-list tick order = HANDOFF row order).

2026-12-04 · round 1 (r390 reshaped home): scored `/` **8/10** (anchors: no veto;
direction/flows/hero hold; 问题 1–5 = medium set) + fresh visitor→sign-up UX walk
(390/1440). Re-verified the round-0 fix list measured: B0-1 marquee pause PASS
(aria-pressed + real pause, 6/6 size×theme), B0-2 chip contrast PASS (4.00→6.99 light /
6.33 dark), B0-5 box-in-box PASS (rows unboxed), B0-3 PARTIAL (6 fixed blocks ≥1.35 but
3 feature cells 1.26), B0-4 PARTIAL (label↔numeral agree 0–1 wobble/size; dots drift
23–28 positions), ratio-bidi FAIL (2 of 5 spots — float «30 / 12», levels «20 / 7»,
srail), entrance FAIL as written (opaque mdk-splash 0→~2.25 s every full load vs ≈1.2 s
acceptance). 7 defect rows B1-1…B1-7 in HANDOFF «Defects from B (round 1)»; report
`REVIEWS/ROUND1-home.md`; measured evidence `EVIDENCE/B-round1/` (probes/crops/walk).
NEXT: A/lead fix B1-1…B1-3 (contract set) → re-verify the same fix-list order at
390/768/1440 light+dark and re-score home; teacher dashboard re-review still open.
