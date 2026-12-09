# r410 GATE-NOTES — what this round changed (for the gate owners)

## Pixel baselines (do NOT regenerate — list of altered surfaces)

The r410 waves re-render these cells (all deliberate, contrast/a11y/responsive
repairs — regenerate only after r410 merges):

- **Every authenticated shell** (`.has-shell`): amber-fill labels (buttons,
  notif badge, progress tiles) are now `--w-ink-on-amber` #1E1A3C instead of
  the per-theme ink (identical in LIGHT, correct-ink in DARK); eyebrow/chapter
  titles shift amber-deep → amber-text; the active rail/dock row loses the
  legacy 2px crimson tick (one marker: the amber travelling pill); the
  compact-density rail rows are 44px on touch (38px only with a fine pointer).
- **Landing (`/`, w2 sheets)**: hero chips 12→13px; skin-state/ring-cap
  11→13px; sticky CTA grows with content; header/menu links wash only on
  fine pointers; footer «مطبوعة» plates unchanged.
- **`/experience`**: THE re-anchor — `html:has(.exp-root) { font-size: 16px }`
  (the spread micro-type read 4–7px on phones; now 8.8→13px floors). The
  whole surface re-sizes; treat every exp cell as altered.
- **`/app`**: the flow demo rides px floors (13/16px) instead of the fluid
  root's 5.73px @1440.
- **PDF viewer**: buttons/pills/inputs min-height (not fixed) + 44px on ALL
  coarse pointers (tablets included); page-number input grows at zoom.
- **Admin students search**: focus carries the contract ring (royal).
- **Buttons everywhere**: `block-size: 40/48px` → `min-block-size`
  (pixel-identical at rest; grows at 200%+ text zoom); labels wrap ≤640
  (was ≤420).
- **Topbar**: min-height + safe-area-top inset (landscape notch).

## Stylelint axes (ratchet DOWN, recorded)

| axis | before | after | baseline |
| --- | --- | --- | --- |
| stylelint errors | 0 | 0 | 45 |
| stylelint warnings | 179 | 172 | 125 (tracked) |
| `!important` | 139 | 119 | 140 |
| raw z-index | 64 | 64 | 64 (at ceiling — the r369 ladder audit is the next owner) |
| raw hex (outside sanctioned) | 40 | 30 | 40 |

`--update` after merge: yes — `importantDeclarations` 140→119 and `rawHex`
40→30 are legitimate drops (dead forces retired, literals tokenised to the
contract twins); commit the JSON with `r410` in the reason.

## Tests re-pinned (deliberate semantics changes)

- `tests/unit/assets.test.ts` — the heading preload asserts
  reem-kufi-arabic-**600** and asserts the 700 face is NOT preloaded
  (the R322 §7-4 note always said 600; the href never followed).
- `tests/unit/r305-nav-maps.test.tsx` — the «المزيد» dock trigger asserts
  aria-haspopup is ABSENT (the drawer is a nav sheet, not a menu; the
  token announced a menu that never appeared).

## Deferred (documented, not blocking)

- z-index axis at ceiling (64): needs the r369 sheet-by-sheet ladder audit
  (the r404 precedent shows the method: per-sheet stacking rungs).
- tokens.css superseded crimson canon (armed-but-overridden): retire in a
  dedicated commit after this round lands.
- Breakpoint drift 639↔640 / 768↔767 / 1024 min+max overlap: cosmetic
  (documented in the responsive audit D12); unify when touching those files.
- The tablet band (641–920) stacked-table twins for >6-col rosters:
  scroll wraps are present and focusable; column-priority hiding is the
  candidate enhancement.

## Visual verification (post-wave)

4 Playwright shots (landing 390 light/dark, auth 390, auth 1440) reviewed
by the VLM fresh-eyes pass: landing light/dark PASS (the dark amber CTA
now shows the dark on-amber ink — the wave-1 fix rendering live); auth
390 PASS. The VLM flagged four auth-page claims (broken heading shaping,
8px subtitles, clipped toggle, garbled glyphs) — the DOM forensic
(`/scripts/r410-auth-forensic.cjs` pattern, scratch) DISPROVED all four:
the heading renders Reem Kufi 600 38px (the preload re-pin working), every
text seat is px-floored 15–16px, `hits: []` on the button/toggle overlap
sweep, no non-Arabic glyphs exist in the source. Recorded here so the
next reviewer does not re-chase them: **the VLM misread the geometric
Kufi aesthetic as a shaping bug** — verify claims with computed styles
before acting.
