# r390 MOTION-COVERAGE

`oil-motion-effect` requires: every animated element uses a recipe from the
skill (never a cheap default), every effect has a `prefers-reduced-motion`
equivalent, and `motion_check.mjs` is run per page family.

## Run log

| family | command | result |
|---|---|---|
| home `/` | `node .agents/skills/oil-motion-effect/scripts/motion_check.mjs http://127.0.0.1:5310/ --json` | **6 findings — not yet fixed** (below) |

## Home page findings (measured 2026-12-04, 1440×900)

| level | code | detail | decision |
|---|---|---|---|
| error | `scroll-reveal-everywhere` | 18 sections fade-rise on scroll | open — the skill wants this reduced to one or two guided moments; the landing's band reveals are the product's existing narrative and need a per-band decision, not a global off-switch |
| error | `slow-entrance` | first-screen entrance totals 1600 ms across 3 elements (target ≤ 800 ms) | open — traced to the session intro beat + hero rise; the intro beat is pinned by e2e, so it is changed together with its fixture |
| warn | `scale-from-zero` | one element scales from a very small size | open — identify the seat, start panels/cards at ≥ 0.95 |
| warn | `big-hover` | one hover moves > 6px / scales > 1.05 | open — reduce to 2–4px / ≤ 1.03 |
| warn | `long-transition` | one interface transition > 600 ms | open — buttons 150–300 ms, panels 250–400 ms |
| warn | `long-frames` | 6 frames > 50 ms (max 280 ms) | **environment-inflated**: 2 vCPU, no GPU, software rasterization. Must be re-measured on a normal machine before being treated as a product defect |

Already correct and verified in the source: durations and easings come from the
motion tokens (`--motion-duration-*`, `--ease-*`); the marquee, the cue bob and
the float entrance all have reduced-motion kill switches
(`[data-reveal] { animation: none }`, `.w369-hero-cue-dot { animation: none }`,
`.w369-tour-stage { animation: none }`); no layout property is animated.

## Not yet covered

teacher · student · admin · quality · owner · institution · shell · data-viz —
no `motion_check` run yet; no coverage table rows yet.
