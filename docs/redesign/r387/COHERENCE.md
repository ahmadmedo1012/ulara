# r387 COHERENCE (lane H) - measured before / after

Instrument: `docs/redesign/r387/harmony-audit.mjs` (computed-style census, 7 routes x
390/1440 x light/dark x clean+stress fixtures, production build of main 8af53fe4 on
`vite preview`). Raw numbers: `harmony-before.json`.
Run: `npx tsx docs/redesign/r387/harmony-audit.mjs --widths 390,1440 --sets clean,stress`

Note: font-size counts are fluid-resolved (the fluid ladder yields different px at
390 and 1440), so they exceed the base-step count; compare like with like (same widths).

## BEFORE (main 8af53fe4)
| metric | measured | target |
|---|---|---|
| distinct font-size (resolved) | 34 | base steps <= 9 |
| line-height pairs | 72 | one per step |
| font weights / families | 6 / 3 | - |
| border-radius | 8 | <= 5 |
| box-shadow strings | 14 | <= 3 (+accent) |
| control heights | 9 | <= 3 (36/44/48) |
| icon boxes | 18 | {16,20,24,32} |
| icon stroke widths | 5 | - |
| gap pairs | 21 | - |
| transition/animation durations | 12 | motion tokens |
| easings | 3 | one family |
| off-token colours (dE > 3 vs nearest seat) | 26 | 0 |
| pure black/white (alpha >= .5, non-shadow) | 7 | 0 |
| cool-hue (190-300 deg, chroma > .03) colours | 78 | info/links only |
| near-duplicate colour seats (dE < 3) | 54 | 0 |

## AFTER
Pending (patches follow; each is measured with the same command).

NEXT: classify control heights >48 (buttons that are cards) vs real controls; map off-token list to seats.
