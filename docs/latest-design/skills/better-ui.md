# better-ui — applied

Scope: surfaces + icons (`components.css`, `icons.css`, `Icon.tsx`).
Method: the skill's exact-value polish rules (radius, optical alignment, shadows, icon states).

Findings
1. Radius: one family (22px cards, pill buttons, `--r-full` for circular primitives) — no orphan
   radii; the gate rejects raw values.
2. Optical alignment: icon wells carry a 1px baseline nudge (`margin-block-start: 1px` seats), and
   the mark is optically centred in its box.
3. Shadows: three token steps only (rest/raised/overlay), never a bespoke shadow.
4. Icon states: `Icon.tsx` is the only Lucide entry (`check-icons.sh` enforces), size/stroke from
   tokens; no mixed stroke widths.

Status: applied as audit; no finding.
