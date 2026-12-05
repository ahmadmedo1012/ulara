# better-layout — applied

Scope: layout + RTL mirroring (`styles/*`, `patterns.css`, `layout.css`).
Method: the skill's grouping/alignment/reading-order/translation-room rules.

Findings
1. RTL: zero physical `margin-left/right`/`padding-left/right` in the whole styles tree; logical
   properties everywhere (`inset-inline-*`, `margin-block-*`).
2. Two physical `left`/`right` uses remain and are intentional: the skip-link centres with
   `left: 50%` + translate (symmetric), and the stage pill anchors at `left: 0` because its x comes
   from a rect measurement (direction-independent). Both verified, not bugs.
3. Reading order follows DOM order; no `order:`/`row-reverse` tricks in shell layouts.
4. Translation room: the Arabic copy is the primary string; Latin runs get their own `dir` islands
   so mirroring never re-orders a number/unit.

Status: applied as audit; no lawful change.
