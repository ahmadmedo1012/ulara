# LANE 3 — LIFE.md — the three-tier plan per surface

Every surface below gets its three tiers — what moves, why, with which spring, on which
trigger, and its reduced-motion twin. Springs are the LIFE CONTRACT tokens
(`styles/tokens/life-contract.css`) only; no ad-hoc curves, no magic durations.
Conventions: one entrance per container (never block + children both); choreography
never blocks interaction; nothing moves while body text is being read; exam/grading/
admin = response tier only.

Legend: G = `--life-spring-gentle` (570ms) · S = `--life-spring-snappy` (375ms) ·
L = `--life-spring-lively` (600ms, rare arrival moments only) · stag = `--life-stagger`
48ms, capped by `--life-stagger-max` 480ms.

---

## Student dashboard — `/student/dashboard` (`pages/student/DashboardPage.tsx`)

**Response (always, instant).** Existing world press/hover/focus on buttons, rows, links;
KPI numerals count via the motion kit's `CountIn`; pending→resolved handoff rides the
r395 reserved seats (no CLS). No new response-layer work needed.
**Narrative (one-time entrance, light).** Sections settle in deliberate order on first
sight — [01] semester → hero → today's rows → disclosures → momentum → AI row:
- hero + disclosures + momentum + AI: `data-life-reveal="children"` — the section's own
  blocks rise (`--life-rise-sm` 6px, G), each next block delayed one stag.
- [02] اليوم: `data-life-reveal="rows"` — the week strip rises (G), then today's actions
  cascade row by row (S) — the «next actions» read top-down as a wave.
- [01]: `data-life-reveal="meter"` — the SectionBar rises; the ruler DOES NOT fly in, it
  draws itself (below). Nothing here repeats on scroll (seen-once via `revealOnce`).
**Ambient (rare, slow, meaningful).** None on this surface by design — the dashboard is
a work area; the one instrument moment is the meters' single draw-in:
- `RulerGauge` / `CourseBar` fill animates from scaleX(0) to its **real** value once seen
  (G); the reading (tick / `W07/16` head) fades in after the fill settles (S, delayed).
  The keyframe supplies only the empty start — the end is the element's own computed
  fill, so a pending or poisoned payload can never invent a sweep.
**RM twin:** tokens collapse (1ms, `linear(0,1)`); groups reveal instantly; meters print
their value; the sheet is fully static and complete.

## Courses `/student/courses` + course detail + training tracks

**Response:** existing row/press grammar. **Narrative:** the shared `CourseBar` draws on
reveal (same draw law as the dashboard). **Ambient:** none.
Remaining (honest): course-card hover lift + section/lesson nav sliding indicator +
shared-element course→detail (needs a lane-1 prop passthrough — see REQUESTS.md).

## Lecture player — `/student/lectures/:id` (`VideoPlayerChrome.tsx` + `player.css`)

**Response:** chrome auto-hide transitions (existing), scrub slider with RTL keys,
`vpc-menu-in`. **This round's law fix:** played/buffered fills converted from layout
`inlineSize` to compositor `scaleX` (origin = inline-start edge, `[dir=ltr]` twin);
playback updates ease with `--motion-duration-short`/standard so the 4Hz timeupdate
reads as one drain; **scrubbing snaps** (`[data-scrubbing] .vpc-played { transition:
none }` — the scrub must lead, never lag).
**Narrative:** none (a concentration surface). **Ambient:** none.
**RM twin:** `.vpc-played` transition killed in the existing RM block; chrome reads via
opacity only (existing).

## Exam runner — `/student/online-exams/:id` (`OnlineExamsPages.tsx`)

**RESPONSE TIER ONLY — calm, silent. Zero ambient, zero parallax, zero entrance
choreography (a scrolling paper must never animate while it scrolls).**
- answer press: the row tints instantly (existing) + the row settles on
  `--life-spring-snappy` (`scale(0.992)`);
- selection = the surface's ONE signal moment: the filled check pops in (L, from
  scale 0.6 — small amplitude, rare);
- qmap dots: same spring press (`scale(0.94)`);
- the time rail drains with G instead of stepping once a second (compositor-only on a
  2px hairline; the urgent re-ink stays instant);
- autosave: the existing `oex-save-in` chip; saves chain per-question (existing).
**Scroll discipline (r387) preserved:** the re-listed transition shorthand keeps
background/border/color first; `.is-scrolling .oex-qmap-dot { transition: none }` keeps
its higher specificity and snaps everything during scroll.
**RM twin:** transitions collapse via tokens; selection reads by color/ARIA alone.

## Exam list + moderation + grading + admin tables

Response tier only — primitives' press/focus; nothing added this round on purpose
(restraint by context; never decorate while someone works).

## Messages — `/student/messages` (shared inbox, student + teacher)

**Response:** row press/focus (existing primitives); compose modal rides lane 1's
overlay sheet motion. **Narrative (light):** day headers fade and rows cascade in DOM
order (= chronological, S, stag-capped); a row mounting later — a new message or the
next page — rises with the same spring because the rule matches on insertion.
**Ambient:** none.
**RM twin:** rows render instantly; arrival reads via the unread chip (color/ARIA).

## Teacher surfaces — `/teacher/**`

**Response:** upload meter (`VideoUploadField`) already rides scaleX; each progress
chunk now settles with G instead of stepping. Dashboard/primitives unchanged.
**Narrative/ambient:** none — work areas.
Remaining (honest): grading next/prev submission slide + live total, exam-builder drag
reorder FLIP, live-monitoring event slides (FINAL.md).

## Community + competitions + profile/settings + DocumentViewer/PDF

Response tier only; no motion added this round (restraint + budget). Remaining items in
FINAL.md. DocumentViewer keeps the existing pdf annotation-jump press law.

## Print documents (certificates, transcripts, schedules, grade reports)

**No motion — by law.** Typographic excellence in `@media print` only; nothing animated
ever renders in print contexts.

## Budgets (measured/recorded)

- Added JS per surface: `useLifeReveal` ≈ 0.4 KB gz (one hook, shared); engine files are
  the contract's own (already counted at contract commit). No new dependencies.
- CSS added: one LIFE v1 layer in `styles/student.css` (keyframes + group variants +
  exam/messages/upload rules) — selectors are new names or additive longhands; no
  layout property animates anywhere (`scaleX`/`translate3d`/`opacity` only).
- Ambient groups per viewport: **0** on every learning surface.
- CLS: all entrances are transform/opacity on already-laid-out content — 0 shift.
- p95 frame: nothing in this round runs per-scroll-tick; the exam r387 discipline and
  the player's compositor fills *remove* work. Formal 4×-throttle capture: remaining
  (FINAL.md honesty note).
