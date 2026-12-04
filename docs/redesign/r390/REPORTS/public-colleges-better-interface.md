# better-interface — public colleges `/colleges` + leaderboard + detail (r390)
## Before (measured, shoot.mjs lint 1440+390)
1. **major · typography** — `smallText` ×10: plan-plate title 8.75px, spec labels 4.58–5.17px (fluid root 8.33px @1440; art sheet authored against a 16px root).
## After (verified re-shoot `/tmp/r390-shots/pub2/colleges`)
- smallText 0 — art type recalibrated to the fluid root (rem ≥1.32 = 11px floor): `.plan-title` 1.5rem, `.plan-spec` 1.45rem, spec labels 1.35rem; phone override retired (base carries the floor).
- Arabic `letter-spacing: 0.01em` on the plate title → 0 (AGENTS §6).
- Console/overflow/images: 0 before and after.
