# better-typography — applied

Scope: type scale, wrapping, features, punctuation (`fonts.css`, `tokens.css`, `base.css`).
Method: the skill's render-level rules.

Findings
1. Features: `kern/liga/calt` declared; `tnum` deliberately NOT declared because the shipped faces
   have no `tnum` feature (measured with fontTools, documented at the seat) — the skill's
   "verify the feature exists" rule, taken further than the skill asks.
2. `font-synthesis: none` added this branch: draw the weight, never fake it.
3. Wrapping: `text-wrap: balance` (8) on headings, `text-wrap: pretty` (5) on prose; measure caps
   72/64/42ch keep lines under the 80-character rule.
4. Arabic rules: `letter-spacing` never negative on Arabic (enforced by comment + review), and the
   line-height floor `max(dsLh, 1.35×fs)` holds at 12 seats.

Status: applied; one fix landed (font-synthesis), rest verified.
