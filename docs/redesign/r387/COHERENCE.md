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
| step | radius distinct (clean, 390+1440) |
|---|---|
| before | 8 |
| patch 2: --r-sm := --r-xs (10px -> 8px, web only) | 7 |

Pixel diff vs before (28 frames, reduced motion): 0 px changed on 12 frames; the other 16 change <= 284 px each (corner pixels of 80 formerly-10px elements).

NEXT: classify control heights >48 (buttons that are cards) vs real controls; map off-token list to seats.


## AFTER (patches 1-5 + instrument corrections, same command, clean+stress, 390+1440)
| metric | before | after |
|---|---|---|
| distinct font-size (resolved) | 34 | 32 |
| radius | 8 | 7 |
| box-shadow strings | 14 | 13 |
| off-token colours | 26 | 4 |
| cool-hue (190-265 deg) colours | 78 | 11 |

Instrument corrections (not product changes): (1) seats of BOTH themes count as token
seats (dark surfaces sit inside light pages: preloader, phone mock); the 26 -> 4 drop is
this, not a code change. (2) the cool flag excludes the indigo ink (hue ~285); the 11 left
are the `--c-sky-*` seat family (hue 237-252), a token set, not leaks.
Remaining 4 off-token = 2 colours (#0f766e, #6d28d9) on teacher-dashboard avatars: user
data (`avatarColor` from the fixture/DB), not a code colour.
Pure black/white (7): all equal the `--white`/`--black` seats; `rgb(0,0,0)` svg fill x64 per
theme = SVG default fill on stroke-only shapes (to trace per component, not changed).
Near-duplicate seats (dE < 3, within a theme) = 54: mostly the pastel `*-bg` tint family
and neutral steps 0/50/100 (dE 0.45-2.95). No merge made: names are the mobile contract.
