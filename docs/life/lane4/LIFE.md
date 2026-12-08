# Lane 4 — LIFE.md — the three tiers per surface (mobile app)

The contract: `apps/mobile/src/brand/life.ts` (the mobile mirror of the web LIFE CONTRACT v1 — same springs: gentle 170/26/1, snappy 380/30/1, lively 240/17/1; stagger 48ms capped 480ms; rise 14dp; scale-from 0.96; shimmer 1600ms). One physical language on web AND app.

Reduced-motion twin (every row below): reanimated builders ride `ReduceMotion.System` AND the app's `useReduceMotion` gate double-covers — the equivalent state still communicates through colour/outline/instant swap, never "nothing happens". The emulator gate (`lib/emulatorGate`) additionally disables DELAYED entrances on non-physical devices (the 2026-11-13 forensics: staggered strands at opacity 0).

## The tiers

- **Response** — always on, < 100ms, physics (press dip, slide, bloom, tick).
- **Narrative** — scroll/route choreography, stagger, arrival.
- **Ambient** — rare slow loops; ≤ 2 groups per screen, paused offscreen/reduced.

| surface group | Response | Narrative | Ambient |
|---|---|---|---|
| **Shell chrome** (TabBar, SideRail, AppTopBar) | tab press opacity dip; dot SLIDES on the snappy spring; icon morph + badge pop | — | none (chrome never loops) |
| **Tactile Button/IconButton** | 2dp travel + spring release (press-only spring), loading spinner, light/heavy haptic on commit | — | none |
| **Cards/rows/chips** (Card, LedgerRow, DataList rows) | ds dip 0.98/0.92 in 90ms, snappy release; surfaceHover colour | DataList first-paint: no per-row animation by design (FlashList recycling would re-fire entrances on scroll-back — motion on every scroll tick is BANNED; screen-level sections stagger instead) | none |
| **Sheets** (AppSheet + presets) | present/dismiss on the snappy spring with velocity carry; pan-down + backdrop tap; rows cascade with capped stagger; selection tick | — | none |
| **Toasts** | arrive: snappy spring + fade; leave: 160ms ds exit; press dip; notify haptic via onShow slot | — | none |
| **Dialogs** (ConfirmDialog) | arrival scale 0.96→1 (snappy); backdrop fade | — | none |
| **Fields** (Field, SecretField, SelectField, SearchBar) | focus bloom (ink ring settles, transform/opacity only — no border layout flip); error nudge ±4dp settle; secure-toggle swap | — | none |
| **Segmented/ChipGroup** | slab SLIDES to the new segment (snappy, RTL-aware); chip dip; selection tick on pickers | — | none |
| **Progress** (ProgressBar, RingProgress, CountUp) | bar DRAWS (scaleX from reading-start edge, 420ms ds, re-animates from current fill); ring fills with the ds ease; numbers count once on arrival | dashboards: KPI bands stagger in (existing) | none |
| **Skeletons → content** | shimmer 1600ms sweep (paused under reduced motion); the tri-state swap is the DataList mount — no cross-fade yet (honest gap, see FINAL) | — | the shimmer is the only loop, ≤ 1 per screen, static bones keep none |
| **Student home + flows** | all response tier above | dashboard sections stagger (existing), continue-learning cards dip | none — work area restraint |
| **Teacher home + flows** | same | dashboard stagger | none |
| **Admin/Quality/Owner dashboards** | response tier only | light section stagger (admin/owner/quality dashboards) | none — governance surfaces stay calm |
| **Institution workspace** | response tier (rows, cards, sheets, fields) | section stagger added this round | none |
| **Exam runner / assignment / grading / document viewer** | response tier ONLY (buttons opt out of haptics — silent focused run; ProgressBar still reports state honestly) | none | none — never decorate while someone concentrates |
| **Auth + onboarding** | fields/buttons response | onboarding: page turns directionally (arrives from the reading-end edge, RTL-aware; the old page leaves on the ds exit), plan draw-in (existing) | onboarding only: ONE ambient group — the art-plate breath (9s half-swing, ±5dp + 0.6% scale, transform-only, cancelled on page change) |
| **Public pages** (search/about/help/legal…) | response tier | light entrance on section headers | none |
| **Notifications/community/competitions lists** | row dip; sheets/fields response | DataList (no per-row enter, see above) | none |
| **First frame (splash → home)** | splash grounds the world palette; fonts load before reveal (no swap jump); no white flash (expo-splash-screen onReady) | Boot continuity: the splash mark hands off to the first screen (≤ 1.0s, skippable) | none |

## Ambient inventory (whole app)

1. Onboarding art-plate breath (ONE group: slow ±5dp drift + a hair of scale, desynchronised by its odd 9s half-swing, transform-only, paused under reduced motion, cancelled on page change).
2. Skeleton shimmer (loop ≤ 1.9s, single seat, honest-load only).

Nothing else loops. No infinite decorative spinners; the indeterminate RingProgress spin (900ms) is a STATE, not decoration, and freezes under reduced motion. (Round-1 review caught the plan promising two drift loops that didn't exist — the inventory now matches the code, exactly one onboarding group.)

## What we deliberately did NOT do (and why)

- **Per-row `entering` on DataList/FlashList**: recycling re-mounts cells — entrances would re-fire while scrolling (banned: "motion on every scroll tick without rAF throttling"). Life comes from the shared rows' response tier + screen-section narrative.
- **Floating labels on Field**: the label-above-field is the app's Arabic-first register (RTL label/input pairing pinned by tests); a float would re-layout every form screen. Focus bloom + nudge deliver the field life without a form-wide relayout risk.
- **KpiCard count-ups**: the one-formatter law (`num()` Latin tabular) vs CountUp's plain digit shaping would drift on grouped thousands. Dashboards that need count-ups use CountUp directly where the face is already plain.
