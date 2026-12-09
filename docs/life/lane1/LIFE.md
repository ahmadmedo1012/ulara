# LIFE.md — the three tiers, per surface (lane 1)

Every lane-1 surface gets a written plan for **Response / Narrative / Ambient**,
or an explicit "response tier only, because …". Status after this round:
✅ = shipped in this branch · ◻ = planned (recorded here, honestly not shipped).

## `/__design/life` — the Life Lab (this round's core) — ✅ full three tiers
- Response: every lab control answers with the `snappy` spring; the race button
  drives three real `linear()` springs; Button loading→success morph exhibit.
- Narrative: sections arrive via `revealOnce`/`staggerIn`; scroll progress bars
  (page + section) are rAF-throttled, transform-only.
- Ambient: exactly ONE group — the breathing-shapes stage via `ambientLoop`
  (offscreen/hidden/RM pause), shapes on the `--w-shape-*` palette with
  desynchronised 9s/14s/26s loops. Measured overshoot of the exhibited springs:
  lively +12.5%, snappy +2.3%, gentle 0% (rAF samples, see FINAL.md).
- Reduced motion: the lab toggle writes the same custom properties the engine
  reads (simulation = the real path); OS-level RM stays authoritative.

## Primitives (`components/primitives`, `components/patterns`) — ✅ response tier
- API unchanged (lane-1 rule). Added life WITHOUT touching their contracts:
  `useFlipList` (lib/life/flip.ts) for list enter/reorder; count-up through the
  existing `CountIn`/`useCountUp` path; tactile press from the world contract
  already composited (translateX thumbs, scaleX fills — verified in census).
- ◻ planned: FLIP adoption inside `RowList`/`TodayList` reorder moments;
  sheet open-origin retune to `snappy` (the conductor already runs
  transform/opacity; only the token seat changes — needs its own review pass
  with the sheet-conductor e2e suite).

## Shell + route choreography (`lib/motion/worldTransitions.ts`, `theme.css`) — ✅
- Response: focus rings, press recipes unchanged.
- Narrative: directional, RTL-aware route transitions (forward travels toward
  the inline-start via `--w-route-sign`), replace = cross-fade; VT seats ride
  `--life-route-dur` + `--life-spring-gentle` with world-rung fallbacks;
  shared-element helper shipped (`lib/life/shared.ts`) for card→detail.

## Back-office (`pages/{admin,quality,owner,institutional,settings}`) — response tier ONLY, because
  these are work surfaces: tables, grading, moderation. Doctrine forbids
  ambient/parallax where people concentrate. No ambient motion was added here;
  `check-life` census flags owner.css's 4 named-ambient loops as the FIRST
  retirement candidates (see GATE-NOTES). ◻ planned: bulk-action undo toast
  choreography + data-change amber underlay (P5/P6, next round).

## Charts (`components/charts`, `lib/chartTheme.ts`) — ◻ planned (P5)
- Plan: draw-in once via stroke-dashoffset/scaleX through `springTo`,
  tooltips follow with `snappy`, hover focus-dims series, number tickers via
  `useCountUp`, row insert/remove FLIP. Not shipped this round — no chart
  surface was rewritten without its pixel baseline re-pin.

## Type (`styles/fonts.css`, `LifeHeading`) — ✅ response + light narrative
- `<LifeHeading>` word-level kinetic heading (words ONLY — Arabic never split
  by letter; RM = plain text); `text-wrap: balance` on display seats; tabular
  Latin numerals through the ONE formatter (`utils/numbers`).
- The pairing itself stays (IBM Plex Sans Arabic + Reem Kufi display) — the
  specimen audit (TYPE-AUDIT.md) found the shipped subsets complete; see the
  measured mark-air-gap note there before "fixing" anything.
