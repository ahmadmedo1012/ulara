# r390 HANDOFF — «إتقان المهارات الثلاث»

Round lead: local agent. Branch `r390/skills-mastery` cut from `origin/main`
`9bb370c0` (2026-12-04).

## Lanes

| lane | owns |
|---|---|
| **lead** | skills install, tokens + primitives (sole editor of `shared/design-tokens.json` and shared CSS), home page, public pages, integration, milestones, `DESIGN.md` + registry |
| **A — producer** | teacher, student, admin, quality, owner, institution + shell: north-star → build → `shoot` loop → `better-*` → ui-ux-pro-max → motion → `break`/`state-machine` |
| **B — reviewer** | independent review (fresh context per round, never edits product code), `interface-review` on the branch diff, accessibility audits, `break` stress pages, browser re-verification at 390/768/1440 in both themes |

Neither sub-agent has been spawned in this workspace yet; the branch carries only
lead work so far.

## Done and pushed

1. **Skills installed** — `.agents/skills/{oil-ui, oil-motion-effect, 16 ×
   better-*/procedures, ui-ux-pro-max}` + three MIT licences (8.3 MB), `name`
   matches every folder, no duplicate names. Registry §6 updated. One commit:
   `chore(skills): adopt oil-ui, oil-motion-effect, better-*, ui-ux-pro-max`.
2. **Browser instruments made runnable** — Playwright chromium + 184 extracted
   Ubuntu libraries + a `--no-sandbox` wrapper + fontconfig, recipe in
   `TOOLING.md`. `shoot.mjs` and `motion_check.mjs` both produce real output.
3. **Home page — first evidence loop closed.** Two viewports shot, findings
   fixed, re-shot clean (0 console errors, 0 overflow, 0 failed images, 0 tight
   leading). New additive token `--lh-read: 1.55`. North-star file written.
4. **Consultations recorded** — `UIUXPRO-NOTES.md`, `MOTION-COVERAGE.md`,
   `SKILLS-USED.md`.

## Open (this is the actual remaining work, not a time excuse)

- Home page: 6 `motion_check` items (18 scroll reveals, 1600 ms entrance, one
  scale-from-zero, one big hover, one long transition; long frames need a
  non-throttled machine).
- `better-interface` baseline + after reports for home and every other family.
- North-star files + full §4 loop for: public pages, auth, teacher, student,
  admin, quality, owner, institution, shell, data-viz.
- Independent reviewer rounds (`REVIEWS/`), two sub-agents, `break` /
  `state-machine` evidence.
- Census collapse (radii ≤ 5, shadows ≤ 3 + accent, off-token colours 0, one icon
  stroke family), `/__design`, `DESIGN.md`, baselines, `FINAL.md`.

## NEXT

1. Fix the home `motion_check` items, re-run, record the numbers.
2. Write `better-interface` baseline for home (ranked report) and fix top-down.
3. Spawn lane A + lane B with disjoint file lanes (`git worktree` off this
   branch), starting with the public pages (A) and the home review (B).
4. Push after every coherent slice; rebase on `origin/main` every ≤ 45 min.
