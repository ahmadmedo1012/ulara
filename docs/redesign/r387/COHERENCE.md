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


## AFTER (patches 1-23, lane-h tree on main d490e5f1, same command, clean+stress, 390+1440)
| metric | before | now | target |
|---|---|---|---|
| distinct font-size (resolved) | 34 | 32 | base steps <= 9 |
| line-height pairs | 72 | 71 | one per step (not started, see below) |
| border-radius | 8 | 7 | <= 5 |
| box-shadow strings | 14 | 13 | <= 3 (+accent) |
| control heights | 9 | 9 | 36/44/48 |
| icon boxes | 18 | 14-16 (two runs; the 21x21 and 9x9 boxes are single-element, timing-dependent) | {16,20,24,32} |
| off-token colours | 26 | 4 | 0 (2 user-data avatar colours remain) |
| cool-hue colours | 78 | 11 | info/links only (`--c-sky-*` seats) |

Icon boxes now (px: elements): 16x16:1624, 18x18:328, 20x20:231, 30x30:160, 22x22:52, 24x24:48, 14x14:32, 10x10:24.
Control heights now: 44:612, 95:156, 46:32, 65:24, 71:20, 108:12, 55:8, 70:8.

Icon size props 13/14/15 -> 16 were applied directory by directory (patches 7-22), each with
before/after frames at 390 and 1440, both themes, inner pages and stateful fixtures
(`exam-runner-capture.ts`, `pdf-capture.ts`, `curriculum-capture.ts`, `auth-flow-capture.ts`,
`vision-settings-capture.ts`). Side effects recorded: AI chat card +2px (patch 17), community
tab strip +3px at 1440 and document viewer header +2px at 1440 (patch 22).

## Line-height pairs (steps with more than one line-height)
| font-size | variants | line-heights (elements) |
|---|---|---|
| 11px | 2 | 18.15px x324, 16.5px x16 |
| 11.9084px | 2 | 19.6489px x152, 17.8626px x16 |
| 13px | 9 | 21.45px x2964, 18.2px x240, 16.38px x196, 15.6px x164, 16.9px x152 |
| 15px | 4 | 21px x776, 24.75px x256, 18px x32, 18.9px x8 |
| 16px | 7 | 26.4px x584, 20.16px x48, 20.8px x36, 16px x24, 19.2px x12 |
| 16.56px | 6 | 27.324px x592, 20.8656px x48, 21.528px x36, 19.872px x12, 24.84px x8 |
| 18px | 2 | 27.9px x12, 29.7px x4 |
| 20px | 3 | 33px x60, 20px x12, 22px x8 |
| 20.16px | 2 | 31.248px x12, 33.264px x8 |
| 22px | 3 | 26.4px x44, 25.3px x8, 27.72px x4 |
| 24px | 2 | 30.24px x24, 24px x16 |
| 31.7557px | 2 | 36.8366px x72, 33.3435px x4 |
| 32px | 6 | 52.8px x60, 35.2px x12, 32px x12, 36.8px x8, 39.04px x4 |
| 46.08px | 2 | 51.6096px x20, 48.384px x4 |
| 84.96px | 2 | 93.456px x4, 90.0576px x4 |

The dominant pair per step is the token pair; the other variants are per-component overrides.
Not collapsed: each change moves text blocks, so it needs its own eyes-first sweep.

Line-height collapse side effects recorded (page-height deltas vs pre-collapse captures,
eyes-first per patch): patch 25 (13px -> --lh-base): bottom nav ~4px taller at 390
(accepted). patch 26 (15px -> --lh-normal): /auth and /login -88px at 1440, -126px at 390
(accepted). patch 27 (16.56px -> --lh-base): /auth /login /register +13px, /colleges
+37px at 1440 / +38px at 390, / home 390 +7px (accepted).

Patch 28 (32px line-height step to `--lh-snug`: h3 base, `.pf-section-title`, `.vision-h2`, brand word, landing numerals). Side effects recorded: home 390 -43px, step-n cards -8 to -13px, wallet/slide rows -4 to -13px; `--fs-h3` is 20px at 390 and 32px at 1440, so the 20px h3 at 390 moves too. Not verified: landing numerals in dark (line-height is theme-independent).

## NOT done (owner decision or out of lane)
- Icon ties 18 (24 uses), 22 (9 uses): equidistant between 16/20/24 steps, untouched.
- Control height 46px (`.w369-arrow`, `r369.css:2805`): equidistant between 44 and 48, untouched.
- Icon sizes 10/11/12 (159 uses): 16 is the smallest box in the target set; rounding is a 33% jump in dense spots, untested.
- Rendered icon boxes 10, 17, 19, 23 are landing `.w369-*` glyph boxes (`styles/landing/r369.css`), landing is lanes C/P.
- Sidebar group chevron renders 14x14 (`.nav-group-toggle`).
- Font steps 15/16/16.56 and the 9-step base ladder: no evidence gathered yet.
- Line-height collapse (table above).
- Near-duplicate seats (54): not merged, seat names are the mobile contract.
- Exams/AI/pdf/curriculum modal sub-forms not opened in every state (see patch reports).
