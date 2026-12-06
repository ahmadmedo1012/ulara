# Web/appearance-total — session progress + resume map

Branch: web/appearance-total (pushed through ba8e8a9a). Never merge to main; PR opens when tasks.md hits 0 unchecked + converge.

## Done (measured, committed)
- W0 complete: spec-kit backbone, delta tool, reference study (corrected), census ranked, skills log.
- Slice 1 (W11+W4+W9 visible): 404 scene fills its arch; hero quick-index station ornament; week-strip short day forms. Delta: 12/66 cells perceptible; CI pixel-baseline regenerated (4 landing movers, committed).
- W1 slice: cold chunk-load blank on public routes FIXED (branded placeholder now paints; verified on capture). 3010/3010 green.
- W2 verified: pops=0 ×12 cells (the owner's pain is dead on main); p95 ~33ms floor at 4× CPU (improved from ~50ms; the ≤24ms budget stays honestly red); two long-frame cells traced (JS main-thread + raster churn) — symbolication follow-up.
- W6 AA: 0 real failures 6 routes × 2 themes (auditor limitations documented).
- W8: r353 route-transition e2e 5/5 (incl. reduced-motion pin).
- W12: LCP 0.38–1.67s, CLS 0–0.024 — inside budgets.

## Resume map (next session, in order)
1. W3 grounds: the 28 RADIUS_OR_SHADOW + 16 DENSITY_CROWDING advisories in docs/redesign/p4/evidence/density-slice.json — one token-vocabulary pass; seam-audit 0 gate.
2. W2 finish: stack-symbolicated trace for landing@390 (18 long frames) — devtools .load tooling; fix; re-probe A/B.
3. W9 forms audit: labels/help/errors/autofill/≥16px on form routes (reuse the AA-audit harness pattern).
4. W7 imagery: OG per family, image inventory (dims/alt), empty-state art census.
5. W10 per family (student → teacher → admin → quality → owner → institution): north-star six lines → better-interface before → recompose → shoot.mjs → independent reviewer ≥9/10 (sub-agent reads the captures) → after.
6. W11 rest: offline/maintenance/403/permission + print/certificates chrome-free render.
7. W13: second census vs W0 + axe sweep + 200% text.
8. W14: converge until Converged; tasks 0 unchecked; DESIGN.md append; FINAL.md (WEB-APPEARANCE-FINAL); merge-tree vs open branches; PR with "Do not merge until the owner approves".

## Instrument commands (all verified this session)
- preview: (cd frontend && npx vite preview --port 4173 --strictPort &)
- delta: ULARA_E2E_BASE_URL=http://localhost:4173 npx tsx docs/appearance/delta/capture.mts --label X ; NODE_PATH=/tmp/deltatools/node_modules npx tsx docs/appearance/delta/diff.mts --label X
- pop-in: cd frontend && REVEAL_PROBE=1 PROBE_ROUTES=/,/student/dashboard PROBE_WIDTHS=390,1440 ULARA_E2E_EXECUTABLE=/home/z/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run probe:reveal
- sweep: npx tsx scripts/audit/p4/sweep.ts --slice
- pixel baselines: dispatch pixel-baseline.yml on the branch ref → download artifact → copy to frontend/tests/pixel/__baselines__ (pinned CI renderer ONLY)
- unit: cd frontend && npx vitest run tests/unit

## Session 2 progress (rebased on main 4ef4e5f5, pushed)
- W3 closed (token-only grounds verified, seam 0, sweep P0=0/P1=0) · W9 closed (forms 0 findings; tables fit/scroll; the 1px tables = AT mirrors) · W7 closed (OG 1200×630, img dims fix, mascot confined) · W4 closed (first/last stop 10/10) · W5 closed (control state census + machine review; transition-audit args injectable) · T103/T104/T205 closed (KEYBOARD DOCK FIX: visualViewport-driven dock-away + .page clearance relax; 3 new unit pins) · T1102 closed (print chrome-free verified) · T802 closed.
- W10: independent review #1 recorded (IMPECCABLE/REVIEW-1.md) — student 8.5, teacher 7.0, admin 6.0, institution 5.0, quality/owner need correct-fixture re-capture; «NO INSTITUTION»→«لا مؤسسة» landed. Remaining W10 fixes queued in REVIEW-1.md.
- Remaining open tasks: T801 (shell e2e — was running), W10 fixes + review #2 ≥9, W13 (second census + axe + 200%), W14 (converge, DESIGN.md append, FINAL.md, PR).

## Session 3 (closing sweep — rebased on latest main each round, pushed)
- W10: review #2 done with corrected harness (correct fixture users + settled captures): student 9 ✓, teacher/admin/quality/owner/institution 8 each with a ranked concrete gap list (REVIEW-2.md). Landed: teacher queue-first, institution Arabic placeholder. The ≥9 gate on the remaining five families = the ranked list above (small CSS/composition fixes).
- W13 measured: sweep P0=0/P1=0, axe 0 serious/critical ×3 routes, 200% text no page overflow (W13-SWEEPS.md).
- Remaining: W10 five-family gap list → review #3; DESIGN.md/FINAL.md appendices; converge; PR — handed to the next session in this file.
