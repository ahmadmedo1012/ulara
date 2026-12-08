# LANE 3 — DECISIONS.md — decisions that cost real thought (5 lines each)

## D1 — Callback-ref `useLifeReveal`, not a RefObject hook
The lane-1 contract ships `useStaggerIn` on a RefObject, but lane 3's containers mount
conditionally AFTER the owner's first effect (dashboard pending→resolved mirror, inbox
loading→rows). A `useRef` effect runs once against `null` and the group silently never
reveals. The lane-local hook uses a callback ref so the reveal rides the element's own
attach. Review r2 note: the hook's `life-arm` seat (added at attach, removed on reveal)
is fail-CLOSED by design — a group stays hidden if its observer never fires (one IO
tick worst-case for in-view groups; no-IO environments fall back to an immediate run;
reduced motion never arms). This mirrors the contract's own `useStaggerIn` trade-off
and was accepted as the flash-free option; content is never hidden when JS is absent
(no arm without JS).
Cost: ~30 min. Files: `components/student/useLifeReveal.ts`.

## D2 — Section variants (children/rows/meter) instead of per-row data tags
`RowItem`/`TodayList`/`RowList` are lane-1 primitives with fixed props — rows cannot
carry `data-life-item`. Instead each section declares ONE variant and the CSS decides
what moves (section blocks, deep rows, or nothing-but-the-meter). One entrance per
container is enforced by construction (variants are mutually exclusive).

## D3 — Exam runner: presses via re-listed transition shorthand, not animations
Overriding `transition` with only `transform` would have erased the existing
color/border transitions (and the r387 measured scroll discipline). The shorthand is
re-listed verbatim (background/border first) + transform on the snappy spring;
`.is-scrolling` snap keeps its higher specificity. No new keyframes on the paper.

## D4 — Player fills: layout `inlineSize` → compositor `scaleX`
The played/buffered fills animated a layout property on every timeupdate (doctrine
violation, reflow per frame). Converted to full-size + `scaleX(frac)` with the
inline-start origin and `[dir=ltr]` twin (the `.oex-time-rail` grammar); playback
eases on `--motion-duration-short`, scrubbing snaps (`transition: none`). Visual
geometry at rest is identical (2px hairline).

## D5 — No GSAP, no Lenis changes, no new runtime
No measured need beat the contract engine in this round: every shipped effect is CSS
keyframes/transitions on contract tokens or the engine's `revealOnce`. Zero added
dependencies; added JS ≈ one 0.4 KB hook. Recorded as the honest budget win.

## D6 — Magnet/tilt deferred on learning surfaces
`pointerLife` is ready, but the hero CTA's press feedback (`.btn` active transform)
would be overridden by the magnet's inline transform while hovering — press > magnet
on a work surface. Deferred until lane 1 bakes magnet+press precedence into the
button recipes (REQUESTS.md).

## D7 — Spec Kit run as files, not via the CLI
`specify` CLI install (uv toolchain) was attempted within the ≤20 min install budget
and was not reachable in this sandbox; the lane created `specs/012-learning-living/`
(spec/plan/tasks/analyze) by hand, following the same pipeline. Noted in GATE-NOTES
as tooling friction, not a gate conflict.
