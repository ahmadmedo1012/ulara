# better-colors — applied

Scope: the token palettes + measured pairs (`tokens.css`, r393 CONTRAST).
Method: the skill's palette/naming/contrast workflow.

Findings
1. Naming: semantic seats (`--text`, `--border-strong`, `--gold-ink`, `--success-*`) over raw
   ramps; the ramp lives behind them and only the roles are consumed.
2. Contrast: every rendered pair measured (r393) — text ≥4.5, UI ≥3, zero failures; the two
   documented exemptions are label-paired amber and the decorative hairline.
3. `check-colors.sh --strict` is green on this branch: the two declarations added are non-colour, no
   raw literal introduced.
4. No palette change: the identity's colours are law (AUTHORITY.md).

Status: applied as audit; no lawful change.
