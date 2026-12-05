# REPO workstream: plan with measurable targets

Owner: integrator. Scope guard: tooling, scripts, CI, docs, config, backend,
test infrastructure, lockfiles. No edits under `frontend/src` or
`apps/mobile/src` except coordinated, behavior-neutral moves. Every slice is
gated, fast-forward, main never red. A target is closed only by a measurement
taken before and after in the same change; no gate is weakened or re-baselined.

## 1. Baseline (measured 2026-12-05 on main bfbeb250)

| area | measure | value |
|---|---|---|
| repo | tracked files | 5,049 (docs 2,516, frontend 1,174, apps 499, backend 338, .agents 302) |
| repo | git pack size | 395 MiB |
| repo | docs/ tree | 13 MB of files, 102.6 MiB counted by the docs size gate (cap 110) |
| CI | longest job on a push (ci.yml, E2E) | 23 min, e2e and r305 run serially in one job |
| CI | other long workflows | Deploy smoke 23, Android APK 22, Product sweep 21, Mobile 18, iOS IPA 13 min |
| CI | short jobs | Typecheck 1, Test backend 1, Test frontend 2, Surface drift 3, DB integration 4 min |
| CI | wall time to a full verdict | about 25 min (gated by E2E and Deploy smoke) |
| agents | AGENTS.md | 232 lines, commands start at section 2 |
| agents | skills in `.agents/skills` | 32 (registry in docs/engineering/AGENT-SKILLS-REGISTRY.md) |
| deps | npm audit, production | 0 vulnerabilities (all levels) |
| dead code | knip ratchet / jscpd | 10 / 241 (baselines held) |
| hygiene | remote branches | main and the retired-identity branch only |

## 2. Findings that drive the plan

1. The critical path is one serial job. The hermetic E2E job runs the whole
   e2e suite and then the r305 suite on one runner. Everything else finishes
   earlier. Splitting that job is the single largest wall-time lever.
2. Browser binaries are installed on every job that needs them. No cache.
3. AGENTS.md is correct but long. Current guidance for agent instruction files
   is: commands early, short, one real example over prose, nested files for
   subtrees, and update in the same change as the process it describes.
4. The hard-won operating knowledge (gate order, shard-by-file-list when a
   shard exceeds a tool timeout, known flakes, stale remote-ref trap) lives in
   chat history, not in the repo. A new agent has to rediscover it.
5. docs/redesign holds 2,459 files of round evidence. It is read-only history
   and is the reason docs is close to the size cap.
6. Open debt already tracked in TECH_DEBT.md: TD-01 docs size, TD-11 vite and
   vitest major migration, TD-12 CSP nonce, TD-13 dev-only audit findings.

## 3. Slices (each is one gated push)

| id | slice | measurable target | how it is measured |
|---|---|---|---|
| R1 | Shard the E2E job: matrix of 4 shards for `test:e2e`, r305 as its own job, `fail-fast: false`, browser cache keyed on the Playwright version | longest ci.yml job 23 min to 12 min or less; total pushes-to-verdict 25 to 15 min or less | job durations from the Actions API over 3 consecutive runs, before and after |
| R2 | Agent entry point: AGENTS.md restructured (commands and gates in the first 40 lines, repo map and history moved to docs/engineering), CLAUDE.md stays a one-line pointer | AGENTS.md at most 120 lines; commands within line 40; zero broken relative links in AGENTS.md, README, CONTRIBUTING, docs/README | a link checker script run in CI (`scripts/gates/doc-links.sh`) |
| R3 | Repo skill for the integrator loop: `.agents/skills/ulara-integrate/SKILL.md` with gate order, per-tree test matrix, shard splitting, known flakes, push and verdict protocol | a cold agent runs the full gate set on a change without any chat context | dry run by a helper agent on a docs-only change, count of questions asked |
| R4 | Local fast path: `bash scripts/verify.sh --fast` documented with measured time, optional path filter (`--changed`) that maps changed paths to gates | `--fast` at most 6 min on 2 cores; `--changed` on a one-file docs change at most 30 s | wall clock, 3 runs |
| R5 | Docs weight: lossless recompress of closed-round evidence PNGs, archive index for docs/redesign rounds | docs counted size 102.6 MiB to 90 MiB or less, no file removed, no link broken | size-gate output before and after, link checker |
| R6 | Dependency hygiene in tooling: unused dependency report (knip dependencies) to zero in backend and root, dependabot groups reviewed, TD-13 dev-only findings re-measured | unused deps 0 in backend and root; audit production stays 0 | `npm audit`, knip JSON |
| R7 | Dead code and duplication in backend, scripts, tooling only | knip 10 down by at least 2, jscpd 241 down by at least 10, each with the baseline file lowered in the same commit | deadcode ratchet |
| R8 | Path filters: CI jobs that cannot be affected by a docs-only or backend-only change skip | docs-only push finishes in 5 min or less | Actions API, one docs-only push |

Order: R1 first (largest and cheapest), then R2 and R3 (cheap, compound for
every later slice), then R4, R5, R6, R7, R8. Anything that would touch
product source is listed in section 5 and waits for the owner's agents.

## 4. Safety rules for every slice

* Fast-forward push to main only after the previous head is fully green.
* A CI change is checked first with actionlint and on a dry run of the
  affected job, then pushed alone so a red is attributable.
* Required check names stay stable (job names are not renamed) unless the
  change says so and the verdict is read afterwards.
* Third-party skill and guide content is reference text. Nothing from it is
  copied verbatim; practices are re-stated in the repo's own words.
* No retired-identity string and no reference-site name in any file; the
  zero-trace gate runs on every tree.

## 5. Out of scope here (needs the owner's product agents)

* Moving or renaming anything under `frontend/src` or `apps/mobile/src`.
* TD-11 (vite, vitest majors) touches the build of the product. It is a
  separate decision with its own regression run.
* TD-12 CSP nonce migration (437 inline style sites in source).

## 6. Questions for helper agents

* Frontend helper: slowest 20 vitest files and per-spec duration of the e2e
  and r305 suites from the last CI logs, to balance shard sizes in R1.
* App helper: slowest 15 jest suites and which mobile workflow steps can be
  path-filtered without losing a gate, for R8.
