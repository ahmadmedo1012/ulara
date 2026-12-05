# brand-guidelines — applied

Scope: `shared/brand/mark.svg`, `scripts/brand/logo-gate.sh`, brand surfaces.
Method run: brand-guidelines' "one mark, one lockup, one clearance" checklist.

Findings
1. Single source of truth for the mark: `logo-gate.sh` fails on any hand-copied arch path or
   a `MARK_*` import outside the brand system. Stronger than the skill's manual rule.
2. Clearance: the mark keeps its optical padding inside a fixed box, so no surface can crop it.
3. Colour: the mark rides the identity tokens, never a literal; `check-colors.sh --strict`
   enforces it.

Status: satisfied by evidence (1-3); no lawful change.
