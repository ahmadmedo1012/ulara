# r390 PLAN — «إتقان المهارات الثلاث» (skills mastery)

Round branch `r390/skills-mastery`, cut from `origin/main` `9bb370c0`
(2026-12-04). Integration to `main` is fast-forward only, at milestones.

## Goal

Apply the three adopted UI skills — fully, not cosmetically — to the home page,
every public page and every logged-in role surface:

| skill | what "fully" means here |
|---|---|
| `oil-ui` (+ `oil-motion-effect`) | six north-star lines per page family → build → `shoot.mjs` loop fixed to zero findings → independent review → second review |
| `jakubkrehel/skills` (16) | `better-interface` ranked report per family, plus the domain skills (`typography`, `colors`, `layout`, `ui`, `motion`, `accessibility`, `writing`) and the procedures (`break`, `state-machine`, `variant`, `interface-review`, `explain-interface`, `afk`, `upskill`) |
| `ui-ux-pro-max` | database consulted per family (`--design-system`, `--rtl`, domain searches), adopted only where it strengthens the identity; rejected suggestions recorded |

## Authority order (binding)

1. repo gates + `AGENTS.md` + `frontend/src/styles/tokens/tokens.css` (law)
2. `DESIGN.md` (identity)
3. `oil-ui` (direction, review loop)
4. `jakubkrehel/skills` (exact per-domain values)
5. `ui-ux-pro-max` (database; never overrides tokens)

## Page families (routes from `frontend/src/lib/routes.ts`)

home `/` · public (about, help, contact, app, legal, colleges, leaderboard,
campus, capabilities, vision, competitions, auth, 404/maintenance) · teacher ·
student · admin · quality · owner · institution · shell · data-viz.

## Milestones

- M1 skills installed + registry + browser working + north-star files + baseline
  `better-interface` reports — **install + registry + browser DONE; north-star
  started (home); baseline reports pending**
- M2 home page (reviewer ≥ 9, `motion_check` clean)
- M3 public pages + auth
- M4 teacher + student
- M5 admin + quality + owner + institution + shell + data-viz
- M6 consistency collapse (census targets) + lock-in, then one full second cycle

## Rules carried from the round brief

- Identity stays: warm paper, indigo ink, amber signal, royal for info only,
  Baloo Bhaijaan 2 + Readex Pro, 22px radii, pill buttons, academic calm.
- ULARA visuals are drawn originals — no stock, no generated imagery.
- Never fake green: a detector is never loosened, a defect is never hidden with
  `overflow:hidden`.
- Tests are law; reconcile markup, never assertions.
- Never touch `backend/**`, `.github/workflows/**`, `heron-identity`, tags, or
  other agents' branches.
