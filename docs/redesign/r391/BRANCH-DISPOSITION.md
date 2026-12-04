# r391 — BRANCH DISPOSITION (verified 2026-12-04, re-derived locally)

Derived with `git fetch origin '+refs/heads/*:refs/remotes/origin/*'`, then
`git rev-list --left-right --count origin/main...origin/<branch>` and
`git merge-base --is-ancestor`. Tags were read with `git ls-remote --tags`.

## Remote heads at verification

| branch | SHA | behind / ahead of `main` | disposition |
|---|---|---|---|
| `main` | `9bb370c0` | — | the only working branch from here on |
| `r390/skills-mastery` | `87a80306` | 0 / **27** | **land into `main`** (§2), then delete |
| `backend/r388-excellence` | `92e0a509` | 238 / **13** | integrate by cherry-pick (§3), then delete |
| `wip/r389-A` | `0ce3f555` | 4 / 0 | **delete** — `merge-base --is-ancestor` ✓ (fully contained) |
| `wip/r389-B` | `0e2cc082` | 48 / 0 | **delete** — ancestor ✓ |
| `backup/pre-r388-2026-12-02` | `8154f081` | 238 / 0 | **delete** — ancestor ✓, nothing is lost |
| the archived look branch (its retired name is not printable — zero-trace) | `770b5896` | 908 / 0 | **KEEP, never touch** (archived old look, outside this work) |

## Tags (unchanged, never touched)

`latest`, `sidestore-latest`, `builds-ledger`, `v1.0.0`, `r369-final-pre-promotion`.

## r390 diff shape (measured)

`git diff --shortstat origin/main...origin/r390/skills-mastery` →
**432 files changed, 126,102 insertions(+), 224 deletions(-)**.
The bulk is `.agents/skills/**` (the three adopted skills, 8.3 MB) plus
north-star/review/report docs and the home/public/auth/teacher fixes.

## Gates that were red on arrival, and why

| gate | state | cause | fix in this round |
|---|---|---|---|
| `scripts/gates/size-gate.sh` RULE 1 | **RED** | two third-party skill catalogs > 500 KB (`ui-ux-pro-max/data/google-fonts.csv` 730 KB, `phosphor-icons-upstream.json` 805 KB) | allowlisted with a reason in `.size-gate-allowlist` (they are the skill's provenance record, not runtime data) |
| `scripts/gates/size-gate.sh` RULE 2 | **RED** | r390 added ~8 MB of PNG evidence to `docs/`, taking the tracked total to 101.1 MB (cap 100 MB) | the 39 r390 evidence PNGs converted to WebP q82 → **−5.52 MB**, references rewritten, manifest in `EVIDENCE-CONVERSION.md`; total now **98,054 KB** → GREEN |
| `scripts/gates/size-gate.sh` RULE 2b / 3 | green | — | unchanged |
