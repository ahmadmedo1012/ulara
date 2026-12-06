# ulara-repo-ops — applied

Scope: this branch's operating rules.
Method: the repo's own ops skill applied literally.

Findings / compliance
1. Branch hygiene: work on `latest-design` from `origin/main`; the skills were stashed across the
   checkout, never committed to another agent's branch (`design/r395-product-surfaces` untouched).
2. Gates: `check-raw-css.sh --strict`, `check-colors.sh --strict`, stylelint on the touched sheets,
   `tsc -p frontend`, and the size gate all run green on this branch.
3. Ceilings/baselines/gates/workflows untouched; no secret written anywhere; heavy skill binaries
   excluded from git and listed in the notice.
4. Ownership: only `frontend/src/styles/{base,components}.css`, one landing plate component and
   `docs/latest-design/**` were edited.

Status: applied; compliance recorded (this is the branch's own rulebook, so this is its audit).
