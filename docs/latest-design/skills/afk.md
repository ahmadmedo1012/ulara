# afk — applied

Scope: this branch, run unattended.
Method: the skill's away-mode contract — improve on a local branch, leave a report, change nothing
outside the branch.

Findings
1. Work landed on `latest-design` only: no main commit, no force-push, no file outside the design
   surface, no baseline/lockfile/OpenAPI regeneration.
2. The report this skill asks for is `docs/latest-design/FINAL.md` (marker `LATEST-DESIGN-FINAL`) plus
   the per-skill records under `docs/latest-design/skills/`.
3. Owner decisions that came up (the 480ms hover roll, `.fb-shot` CLS) are recorded, not decided.

Status: applied as the branch's operating contract.
