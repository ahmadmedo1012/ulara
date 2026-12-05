# PIXEL-IMPACT — what a human must re-baseline at merge time

Marker: `LATEST-DESIGN-PIXEL`. This branch touched no baseline, no pixel fixture, no lockfile,
no OpenAPI document. The list below is what those instruments will report on the next run.

## Render-affecting changes

1. `frontend/src/styles/base.css` — `font-synthesis: none` on `html`.
   Pixels change only if a surface was relying on a synthesized bold/italic that the shipped
   faces do not carry. Baloo Bhaijaan 2 ships 400/600/700/800 and Readex Pro 400-700, so any
   weight outside those cut ranges would previously have been faked; the E2E belts will show it
   as a weight shift, not a layout shift. Arabic text is expected to gain stroke accuracy.
2. `frontend/src/styles/components.css` — `.btn { touch-action: manipulation }`.
   Zero visual delta. Behavioural only (removes the double-tap wait).
3. `frontend/src/components/landing/plates/PlanPlate.tsx` — `width={760} height={740}`.
   Zero visual delta at rest; removes the pre-load reflow of the plan plates. If a pixel cell was
   captured while the image had not loaded, it now shows the reserved box instead of a collapsed
   figure — that is the fixed state, not a regression.
4. `apps/mobile/src/components/ui/surfaces.tsx` — `borderCurve: "continuous"` on the 22 px Card.
   iOS corner geometry shifts from a circular arc to the OS squircle (a few sub-pixel edge pixels);
   no layout shift, Android and web inert. The DS radius value is unchanged (22).
5. `apps/mobile/app/student/schedule.tsx` — Intl formatter hoisted behind a lazy cache. Zero pixel
   delta; the rendered Tripoli clock string is byte-identical.
6. `docs/latest-design/**` — docs only.

## Known shifts left in place (recorded, not fixed)

- `.fb-shot` (owner feedback inbox) still has no reserved box: the screenshot is user-uploaded at
  an unknown ratio. Reserving a fixed box would crop a user's evidence, which is worse than a shift
  on a rare admin surface.
- The 480 ms button label roll (`--t-slow` on hover) stays: it is the documented dual-label grammar
  and its cell is pinned. Flagged as a P2 in `skills/improve-animations.md` for the owner.

## Instruments to re-run before merge

`bash scripts/verify.sh` (full) and the pixel belts (`pixel-check.yml`) plus
`docs/redesign/r387/clip-audit`, `harmony-audit`, `scroll-perf` on the landing routes.
