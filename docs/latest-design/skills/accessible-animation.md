# accessible-animation — applied

Scope: every animated seat + the JS motion libs.
Method: the skill's tiered (not all-or-nothing) reduced-motion pattern.

Findings
1. 77 `prefers-reduced-motion` blocks across 46 sheets; motion tokens collapse to 0 while
   `--motion-duration-page/reveal` keep 80ms — exactly the tiered degradation the skill asks for
   (opacity/colour survive, travel dies).
2. JS side: `lib/motion/pointer.ts` and `sheetLenis.ts` both read the media query and skip the
   engine, so Lenis never fights the preference.
3. The intro gate checks the preference and plays a still frame instead of the sequence.
4. No all-or-nothing `* { animation: none }` hammer — the belt is per-seat.

Status: applied as audit; compliant on all four (WCAG 2.3.3 equivalent).
