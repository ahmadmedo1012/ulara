# Lane 3 — Reference Notes (measured → contract mapping)

Measured with Playwright at 390px and 1440px (raw numbers: `reference-measurements.json`, same folder — not committed to git; regenerate with `scripts/world/lane3-refs.mjs`). System study only — no assets copied.

| Reference | Measured (desktop / mobile) | → Contract token / decision |
|---|---|---|
| **Khan Academy** (learning clarity) | cards `radius 16px`, card padding `36px 32px`; body `14px`; h1 `42px/700` d · `24px/700` m; buttons `40px` h, `radius 8px`, `transition .1s ease-in-out`; dense calm lists, one obvious CTA per block | cards `--w-r-md`–`--w-r-lg` (22px), body `--w-fs-body` 16px (Arabic needs more), headings via `--w-fs-h*`; fast feedback `--w-dur-fast` 160ms; page = ONE "continue" hero + next 3 actions |
| **Coursera** (continue-learning home) | buttons 36–48px h, `radius 8px`; enrolled-course rows with progress bar + resume CTA; h1 28px d / 20px m | control height `--w-control-h` 48px; dashboard hero = enrolled course + progress + resume; compact page h1 ≈ `--w-fs-h3`–`--w-fs-h4` inside app frames |
| **Headspace** (empty states, rhythm) | body 18px, generous leading; huge friendly buttons 76–78px (marketing); calm 2-color language, gentle motion | generous Arabic leading (`--w-lh-body` 1.8); empty states get illustration + ONE quiet action; marketing-scale buttons not used inside the app (48px floor kept) |
| **Zero** (tactile controls) | buttons 56px h, `radius 18px`; shadow recipe `inset 0 1px 0 rgba(255,255,255,.16)` + `inset 0 -4px 0 rgba(0,0,0,.07)` + ring + drop; transitions `0.14s cubic-bezier(.2,.715,.205,.99)` press, `.25–.5s` multi-phase release; skill chips on cards | the `--w-press-*` recipes ARE this system (contract already encodes it); chips = `--w-r-pill`; press travel 2px, release `--w-ease-spring`; durations `--w-dur-fast`/`--w-dur-base` |
| **SOAS** (a11y discipline) | buttons 44–48px h, `radius 4px`; small type 14.4/12.96px; strong focus visibility, WCAG 2.2 AA keyboard flows | 44px touch floor `--w-touch`; visible `--w-ring` focus on every interactive element; keyboard trap-safe modals (already in repo's focusTrap) |

## What the references teach my surfaces (binding decisions)

1. **One obvious next step per screen** (Khan): the student dashboard's hero IS the resume card; everything else is secondary. No competing red CTAs.
2. **Progress is one language** (Coursera/Khan): a single track/fill anatomy everywhere — track `--w-paper-3`, fill `--w-amber` (semester/mastery) or `--w-ink` (per-course), radius pill, NO two-tone fills, no end-ticks, no mono `[01]` indexes on user-facing learning pages.
3. **Tactile everywhere** (Zero): every button/chip/row/tab in my lane gets `--w-press-*`, hover lift, press travel, spring release, `--w-ring` focus.
4. **Calm exam runner**: zero decoration, paper surface, clear timer, no accent colors except the submit state (Headspace's gentle feedback + SOAS discipline).
5. **Chips are pills with soft fills** (`--w-amber-soft`/`--w-ok-soft`/`--w-royal-soft`), not hairline squares.
6. **Density**: Khan-style comfortable density for lists (rows 56–64px), never the sparse 90px-gap schedule page nor wall-of-text.

## Where measurement suggests the contract is wrong for my lane
- None blocking. One proposal: `--w-r-lg` 22px feels right for feature cards, but dense LIST rows read better at `--w-r-md` 16px (Khan cards are 16px). I use 16px on rows/22px on feature panels — both are contract tokens, no change requested.
- Proposal for lane 1 (see REQUESTS.md): app-frame page titles want a `--w-fs-h3`-anchored app masthead (Coursera 28px), lighter than the public display scale.
