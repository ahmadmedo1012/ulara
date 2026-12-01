# Spec kit: summary of the retired `specs/` tree

Status: archived (per the repo's own README and docs/redesign/r375/PROMOTION.md, the work shipped). The `specs/` directory (20 files, ~128 KB) was the
r369 planning set for the remaining rounds of the warm identity. The identity shipped
(promotion record: `docs/redesign/r375/PROMOTION.md`) and live truth is
`frontend/src/styles/tokens/tokens.css` + `shared/design-tokens.json`. The full original
text stays in git history: `git show 16f55b7d:specs/<slice>/<file>`.

Older code comments cite spec numbers 001, 002, 004, 011 and 012 (for example
`contracts/elevation-language.md`). Those spec sets were retired before the tree
reached its current shape and are not recoverable from `specs/`; comments now say
"retired spec NNN" so nobody goes looking for a path that does not exist.

## Constitution every slice inherited

1. A standing rule that blocks a faithful result may change, with a one-line reason in the plan.
   The r369 ledger's maturity ruling outranks it: no mascot on the public surface, no
   "stars" vocabulary, no confetti.
2. Zero trace of retired identities (`bash scripts/brand/zero-trace.sh`).
3. Visual test first: capture and compare sheet shown failing before the slice's code.
4. Floors: tsc clean, behaviour tests green, token and design gates, stylelint 0 errors,
   bundle ceiling, overlap audit 0 findings at 7 widths x 2 themes, one global focus ring,
   reduced-motion fallbacks, 44 px hit floor.
5. Arabic first: RTL, light and dark, phones composed not scaled, diacritics never clipped,
   one emphasised word per heading, no italics.
6. Honest surface: every interactive number is real state with a text readout; no
   gamification claim the platform does not compute; the unit is the mastery point (`xp`).
7. Scope: public site, product shell, role pages, mobile design layer, effects. No new
   backend endpoints.

## Slices

| # | slice | closed |
|---|---|---|
| 00 | reference study | shared measured grounding (reference taken apart: scroll method, patterns, shapes, motion) |
| 01 | inner public pages | the 14 public routes on templates T1 Article, T2 Hub, T3 Detail, T4 Showcase, T5 Focus (auth), each with real loading, empty and error states |
| 02 | product shell | rail, top bar (real points and streak, honest zero state), mobile bar and More sheet, command palette, notifications |
| 03 | role pages + gamification | every role family re-shaped by tokens; points, streaks, levels, badges from existing data |
| 04 | mobile apps | generated tokens, fonts, splash, UI re-skin, icon port, level, streak and badge views |
| 05 | effects + sound | in-product mascot idle only, shared celebration component for recorded achievements, press springs, shimmer skeletons, sound off by default |
| 06 | close-out | dead-code sweep, baselines, gate sweep, Lighthouse, docs, PR |

Task lists in the old tree were never ticked (0 of 67 boxes checked) although the work shipped;
the ledgers under `docs/redesign/r369` through `r383` are the record of what actually landed.
