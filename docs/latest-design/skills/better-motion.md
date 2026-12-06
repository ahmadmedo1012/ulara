# better-motion — applied

Scope: the duration/easing/distance tables, checked against our tokens.
Method: the skill's exact-value tables vs `motion.css`/`tokens.css`.

Findings
1. Press scale: the repo presses with a state-layer wash, not a scale — a deliberate identity choice,
   and the skill allows judgement where size/distance differ.
2. Enter distances: the 8px page-enter rung sits inside the skill's 4-12px small-element band.
3. Durations: short/medium/long ladder matches the skill's 120/200/320ms bands.
4. Icon swaps: the icon well cross-fades (dual-glyph seats) rather than rotating — allowed.

Status: applied as a table comparison; no change (values already inside the recommended bands).
