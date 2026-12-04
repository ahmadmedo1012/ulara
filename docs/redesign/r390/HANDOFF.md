# r390 HANDOFF — «المهارات الثلاث بالكامل» (three skills, fully applied)

Branch `r390/skills-mastery` (off origin/main `9bb370c0`). Integration: lead
pushes FF to main at milestones M1–M6. Skills live in `.agents/skills/`
(oil-ui v0.34.11 @3f16d88, oil-motion-effect same, 16 jakubkrehel skills
v1.23.0 @672ae44, ui-ux-pro-max v2.15.0 @eceaaca) — see
`docs/engineering/AGENT-SKILLS-REGISTRY.md` §6 for the authority order.

## Lanes (disjoint files)
- **Lead:** home + public pages (about/help/contact/app/legal/colleges/campus/
  capabilities/vision/competitions/auth/404/maintenance), tokens + shared CSS
  (sole editor of `shared/design-tokens.json`), skills install (done), registry,
  DESIGN.md, `/__design`, integration + milestones.
- **Sub-agent A (PRODUCER):** teacher + student + admin + quality + owner +
  institution families + shell + data-viz. Own worktree off r390/skills-mastery.
- **Sub-agent B (REVIEWER):** never edits product code; reviews A's and lead's
  families per `oil-ui/references/visual-review.md` + `ux-review.md`, runs
  `interface-review` on the branch diff, `better-accessibility` audits,
  `break` stress pages, browser re-verification. Files defects here.

## Cross-lane requests
- (none yet)

## Never touch
`heron-identity`, tags, releases, `backend/**`, `.github/workflows/**`,
`backend/r388-excellence`, `backup/pre-r388-2026-12-02`.
