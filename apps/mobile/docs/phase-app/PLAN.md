# Phase APP — plan (branch wip/phase-app, base d617341f)

Owner order: next phase on phones/touch. Lane APP: benchmark + design system pass for apps/mobile.
Rules held: no push to main, no force, additive-only DB, no gate weakening or re-pinning of tests to hide
defects, pixel baselines regenerated on CI only, no credentials.

## Steps
| id | step | output | gate |
|---|---|---|---|
| B0 | inventory + baseline gates | B0-INVENTORY.md | typecheck, contract-check, jest, lint (measured) |
| B1 | benchmark of 8 leading apps from public sources, gap table | B1-BENCHMARK.md | sources cited per row |
| B2.1 | touch floor 44 -> 48 dp: shared token `touchFloor`, regenerate, every literal 44 target in app/ re-keyed to the token, net test floor raised to 48 | code + tests | target-size net, type.test, tokens:check |
| B2.2 | theme default for a fresh install = system (existing stored choice untouched) | theme.tsx + test | theme tests |
| B2.3 | token parity test web vs mobile (palette hex, radius, spacing ladder read from shared json and the web generated css) | new jest test | jest |
| B2.4 | design law additions: no literal touch size below the token (static law), 48 dp in DESIGN-MOBILE.md | design-law.test + doc | design-law net |
| B2.5 | remaining gaps from B1 that are code-only and low risk (Arabic type scale check, skeleton coverage check) | per table | jest |

Items that need a device or emulator (side rail, master-detail, home path redesign) are written as proposals, not shipped.

## Slices (each small, based on current origin/main, delivered as a git bundle through main)
S1 = B2.1, S2 = B2.2 + B2.3, S3 = B2.4 + docs.

## Local gates per slice
typecheck, jest (sharded, 1 CPU box), expo lint (0 errors, warnings not increased), contract-check, tokens:check,
fast-lane.sh export gates where the box allows. Deadcode/jscpd/size gates run on the integrator side (reported as not run).
