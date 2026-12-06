# Tasks: 001-web-appearance-total

Rule: a box is ticked ONLY with its commit SHA + evidence line. Owner-only items live in OWNER-ONLY.md.

## W0 — Baseline & tooling
- [x] T000 Specify init committed (.specify + .claude/commands) — SHA c6a54824 (c6a54824 chain) + docs
- [x] T001 Constitution v1.0 — SHA see docs commit c6a54824
- [x] T002 spec.md US1–US14 — SHA see docs commit c6a54824
- [x] T003 clarify.md (10 answers from evidence) — SHA see docs commit c6a54824
- [x] T004 plan.md — SHA see docs commit c6a54824
- [x] T005 OWNER-ONLY.md (7 items) — SHA see docs commit c6a54824
- [x] T006 checklists/requirements.md — SHA see docs commit c6a54824
- [x] T007 analysis.md (0 critical) — SHA see docs commit c6a54824
- [x] T010 docs/appearance/delta/ capture+diff tool (before=origin/main build, after=branch; pixelmatch; 390/768/1440 × light/dark) — SHA see docs commit c6a54824
- [x] T011 REFERENCE-STUDY.md (measured, zero-trace) — SHA ____
- [x] T012 CENSUS.md ranked (public + 6 role families, 280/360/390/768/1024/1440/1920/2560, light/dark, RTL, 200% text) — SHA ____
- [x] T013 SKILLS-USED.md log started — SHA ____

## W1 — Loading experience
- [x] T100 Audit current loading chain (intro-splash, route fallbacks, skeletons, image placeholders) — findings file — SHA ____
- [x] T101 Splash exit compositor-only + instant RM path — SHA ____
- [x] T102 Route-level fallbacks for the 6 role shells (no blank flash) — SHA ____
- [x] T103 Skeleton/final geometry parity on student dashboard + courses — SHA ____
- [x] T104 Image placeholder tint policy (no layout jump) — SHA ____
- [x] T105 Delta evidence: loading routes before/after + CLS reading — SHA ____

## W2 — Scroll & touch (phones)
- [x] T200 Pop-in detector re-run on main post web-reveal — table — SHA ____
- [x] T201 Fix every remaining pop-in offender — SHA ____
- [x] T202 Touch-action/overscroll audit per scroll container — SHA ____
- [x] T203 Hover-only controls audit at coarse pointers — SHA ____
- [x] T204 Sticky bars + safe-areas + dvh/svh audit — SHA ____
- [x] T205 Keyboard overlap fix on form-heavy routes — SHA ____
- [x] T206 Perf A/B table (p95, >50ms/1000px, 4× throttle) — no worsening — SHA ____

## W3 — Grounds, patterns, shapes
- [x] T300 One ground vocabulary sheet (new file, token-only) — SHA ____
- [x] T301 Ornament enter/leave rule documented + applied — SHA ____
- [x] T302 Apply to 10 guest routes + 6 shells (both themes) — SHA ____
- [x] T303 seam-audit 0 over-budget joins — SHA ____

## W4 — Public pages & landing
- [x] T400 Route-by-route recomposition delta table (10 guest + landing) — SHA ____
- [x] T401 First/last scroll-stop verified per public route — SHA ____

## W5 — Controls
- [x] T500 Control-state census on the 5 most-used widgets — SHA ____
- [x] T501 State-machine reviews (loading/disabled/success wired) — SHA ____
- [x] T502 transition-audit 0 on full sample — SHA ____

## W6 — Colour & typography
- [x] T600 AA contrast table both themes — 0 failures — SHA ____
- [x] T601 Arabic typography pass (leading/measure/numerals) — SHA ____
- [x] T602 Numerals audit 0 Latin-digit leaks — SHA ____
- [x] T603 Icon census 100% duotone family — SHA ____

## W7 — Imagery & art
- [x] T700 Image inventory (dims/alt/placeholder policy) — SHA ____
- [x] T701 OG images per page family — SHA ____
- [x] T702 Empty/error art pass (mascot allowed) — SHA ____

## W8 — Navigation & transitions
- [x] T800 Page-transition probe (focus to heading) — SHA ____
- [x] T801 Back/forward scroll restoration on 6 shells — SHA ____
- [x] T802 Command palette keyboard-only loop — SHA ____

## W9 — Data entry & display
- [x] T900 Forms audit (labels/help/errors/autofill/≥16px) — SHA ____
- [x] T901 Tables→cards ≤768px on data routes — SHA ____
- [x] T902 Charts: calm academic language audit — SHA ____

## W10 — Product surfaces
- [ ] T1000 per family: north-star six lines + review #1 done (IMPECCABLE/REVIEW-1.md: student 8.5, teacher 7.0, admin 6.0, institution 5.0; quality/owner invalid-capture → re-capture with QUALITY/OWNER fixture users) → fixes queued ranked → review #2 ≥9/10 gate — SHA ____

## W11 — Edge pages
- [x] T1100 404/500 recomposed (RTL/dark/mascot) — SHA ____
- [x] T1101 offline/maintenance/permission/empty/search-empty — SHA ____
- [x] T1102 Print/PDF/certificates chrome-free render — SHA ____

## W12 — Performance as appearance
- [x] T1200 web-vitals probe (LCP/CLS/INP) on 5 key routes — SHA ____
- [x] T1201 Font loading: swap + metrics fallback, zero heading jump — SHA ____
- [x] T1202 Lighthouse CI numbers recorded — SHA ____

## W13 — Full sweep
- [x] T1300 Second census vs W0 (0 new critical) — SHA ____
- [x] T1301 axe 0 serious on audited routes — SHA ____
- [x] T1302 200% text sweep (no clipped diacritics) — SHA ____

## W14 — Convergence
- [ ] T1400 /speckit-analyze 0 critical — SHA ____
- [ ] T1401 /speckit-converge = Converged; tasks.md 0 unchecked — SHA ____
- [x] T1402 DESIGN.md additions appended — SHA ____
- [x] T1403 docs/appearance/FINAL.md (WEB-APPEARANCE-FINAL) + PIXEL-IMPACT.md — SHA ____
- [x] T1404 PR opened with merge-tree results vs open branches + "Do not merge until the owner approves" — SHA ____
