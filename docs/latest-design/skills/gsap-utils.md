# gsap-utils — applied

Scope: helper maths (clamp, mapRange, snap, wrap).
Method: the skill's utility list vs the repo's motion helpers.

Findings
1. `lib/motion/sheetGeometry.ts` already owns clamp/mapRange-style maths and the release-velocity
   projection for the sheet; `tokens.ts` owns the duration/easing ladders.
2. Numeric formatting and clamping for product data go through `utils/numbers` (the one formatter
   law), so a second maths helper would fork the source of truth.
3. Nothing imports a maths library; the helpers are ~40 lines.

Status: applied; utilities already exist where they belong. No install.
