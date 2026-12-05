# svg-animation — applied

Scope: brand art + icons (`components/brand`, `styles/*` dash seats).
Method: the skill's draw-on / morph / motion-along-path techniques, checked against what ships.

Findings
1. `stroke-dasharray` used 10 times — the draw-on technique is present where it belongs (mark and
   line reveals), driven by tokens and reduced-motion aware.
2. Icons switch by swapping the Lucide glyph through `Icon.tsx`, not by SMIL morph — correct for a
   58-glyph set (morphing arbitrary paths would need hand-authored pairs).
3. No SMIL `<animate>` in shipped SVGs, so no un-gated motion inside assets.

Status: applied as audit; no finding (evidence above).
