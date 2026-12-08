# Spec — 011-public-living (lane 2, LIFE round)

## Why
The world lanes made the public site correct and coherent; the owner's measured
complaint is that it still reads "primitive": nothing breathes, nothing answers
with physics, nothing tells a story in time. This round adds LIFE to every
lane-2 surface under the LIFE CONTRACT v1 (springs, stagger, ambient, pointer
awareness) without breaking a single behavioural pin.

## Constitution extracts that bind this spec
- Motion is meaning (causality, hierarchy, continuity, state) — never decoration.
- One physical language: `--life-spring-{gentle,snappy,lively}` only; no new
  cubic-bezier values, no `ease` keyword, no magic durations.
- Performance honesty: transform/opacity only (grid-template-rows accordion is
  the sanctioned exception); ambient ≤ 2 groups per viewport; everything pauses
  offscreen / hidden tab / reduced motion; reduced motion = static twin that
  still communicates.
- Arabic type is sacred: word-level splitting only, no letter-spacing, no
  per-glyph transforms.
- Truthfulness: numbers count up only from data the code can verify (fixture
  mirrors, marked «بيانات تجريبية»); no invented stats; no stars/sparkles; no
  game vocabulary.
- Legal: nothing copied from any reference — only systems studied.

## User stories
- **US1 Landing as an authored scroll story** — hero kinetic headline (word
  level), magnetic primary CTA (fine pointers), shape composition in depth
  layers with distinct drift phases + pointer parallax ≤ `--life-parallax-near`;
  product windows run short looping DOM/CSS demos (ring fills, lecture
  completes, grade arrives, notification slides) that start at 60% visibility,
  pause offscreen/hidden/RM (static first frame explains).
- **US2 Illustrations with life** — every mk-ill state piece + hero/spot art
  gets 1–3 animated parts via CSS `data-life` hooks keyed on the stable
  registry (`data-mk-ill`), grouped to keep animation targets few; empty-state
  scenes lean toward their CTA on hover/focus; export names unchanged.
- **US3 Living patterns** — pattern system flows: cursor-reactive dot field via
  ONE CSS custom-property mask, drifting ribbon/arc ornaments, continuous
  paper ground with seamless joins; catalogued on `/plates` with specs.
- **US4 Brand + app page** — logo assemble/draw ≤ 1.2 s once (loader already
  has it; brand page showcases it), AppDownloadPage device mockups in HTML
  animating REAL flows (rebuilt, not captured).
- **US5 Auth + register calm life** — floating labels, ring bloom, submit →
  progress → success morph, gentle error nudge, directional step slides;
  keyboard never covers inputs, ≥16 px inputs, autocomplete intact.
- **US6 Content pages** — same reveal grammar on about/help/contact, campus,
  capabilities, colleges, vision, legal; accordion physics; real states only.
- **US7 Edge pages** — 404/403/500/maintenance scenes inherit US2 life; one
  clear action each.
- **US8 Performance & convergence** — budgets held; filmstrip review; full
  sweep; docs complete; PR open.

## Non-goals
- No backend/API/Prisma/mobile-file changes; no gate-file edits; no new heavy
  runtime (no Lottie/Rive/three usage from this lane); no GSAP unless a
  measured need beats the contract (none found).
