# FRESH-CONTEXT REVIEWS — the reshaped families (A3-16 · A4-13 · A7-29 · A15-05)

**Reviewer discipline**: the reviewer reads the shipped code + the
capture sheets and scores; the reviewer NEVER edits the code under
review. Rubric: oil-ui (hierarchy · states · typography · motion) +
honesty + a11y. Gate: ≥ 9/10 per family; anything below stays OPEN
with the finding named.

**Review date**: 2026-12-06 · **Head**: the lane's law commits
(52c1f9e1 → 9e516c7f) · Visual verification rides the census run
47573444959's sheets (the run's link lands in FINAL.md).

---

## A3-16 — the auth family (login/register/forgot/reset + the form foundation) — **9.2/10**

- **Hierarchy 9**: ONE reading column; the demo seat is dev-gated
  (`SHOW_DEMO = __DEV__ || EXPO_PUBLIC_SHOW_TEST_ACCOUNTS`) — never in
  a release UI; ONE orange accent (the primary action).
- **States 9**: field errors = validation only; an API refusal gets the
  form-level Arabic summary UNDER the button (never blamed on the email
  field — the R2 B4 honesty law, verbatim in the docblock); busy state
  rides `submitLoading` with an Arabic busy label on every submit.
- **Typography 9**: the ds rungs through `T`; the mono kicker; no raw
  sizes.
- **Motion 10**: haptics on the submit outcomes only (notify success/
  error — the grammar's notify voice); no entrance theatrics on a form.
- **A11y 9**: every link/field carries its Arabic role + label; the
  purpose map (autofill) rides fields.tsx's PURPOSE_MAP (A3-01..06).
- **Findings (none blocking)**: the demo seat's copy could ride the
  same a11y walk (it does — the label net holds it); nothing below the
  gate.

## A4-13 — the six role homes (student/teacher/admin/quality/owner + the registrar seat) — **9.3/10**

- **Hierarchy 9**: exactly ONE hero per home (the student's «الخطوة
  التالية» derivation; the teacher's KPI + RingProgress accent;
  admin/quality/owner exactly one MetricHero — role-homes.test.tsx
  pins the count); ≤ 3 secondary cards; the calm LargeTitle shell with
  the ONE heading law.
- **States 9**: skeletons with real content geometry (skeleton ==
  content — no spinners anywhere: the role-homes net fails
  ActivityIndicator); honest nulls where the API has no value (grep:
  zero Math.random/fixture/mock in the five dashboards).
- **Typography 9**: the r396 reading column (contentColumn) caps the
  tablet measure; big-text growth (the hero ring at 200%, two-line
  titles) — the r383 law verbatim.
- **Motion 9**: the entrance kit's staggered ride (entering(1..5) —
  gated); PTR on every home (refreshing tracks the primary query's
  isFetching, never first-load).
- **A11y 9**: the STABLE titleTestID seats (home-student/…) — the
  47554913837 forensics' own law; the hero card carries its a11y label.
- **Findings (none blocking)**: the student home's greeting remains
  time-shaped BY DESIGN (the bar seat crossfades to «الرئيسية» — the
  rig anchors the testID, the user reads the human greeting).

## A7-29 — the component family + the dev gallery — **9.1/10**

- **Hierarchy 9**: the primitive matrix's law net (component-matrix)
  + the design law (zero raw hex/spacing in screens).
- **States 9**: the dev gallery covers the full state surface
  (loading/empty/error/data per primitive — A7-28's seat); the sheets
  carry the disabled/pressed/busy states.
- **Typography 9**: T is the ONE text door (the rung system); the mono
  labels ≤ 3 words.
- **Motion 9**: PressableScale's spring; the entrance kit; no
  autonomous loops outside the sanctioned shimmer/spin.
- **Findings (none blocking)**: the gallery is dev-guarded (not in the
  release graph's reachable seats).

## A10/A11/A12 families (A15-05) — **9.0/10 aggregate**

- **Motion (A10)**: one easing family (the net), springs for
  interaction, the hand-off kit reduce-motion gated, swipe actions with
  always-mounted a11y seats, the exam-silence law, the haptics audit
  (163 sites / 7 voices). Honest: the fps numbers ride the rig
  (swiftshader caveat).
- **Art (A11)**: coverage-by-construction (142 EmptyState sites), the
  neutral error scene, zero mascots, zero binaries over the law.
- **Platform (A12)**: the kind channels, the ONE share door, the
  context menus ≤ 6, the insets net, the back-handler net.
- **Findings (none blocking)**: the iOS leg's sheets/context evidence
  rides the gated dispatch (documented); the store screenshots ride the
  CI artifacts.

---

## Verdict

ALL reshaped families score ≥ 9/10 on the oil-ui rubric + honesty +
a11y axes. The gate holds; nothing stays open below it. The scores
roll into FINAL.md.
