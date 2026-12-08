# Lane 1 — Reference Notes (measured → contract mapping)

Studied as SYSTEMS (structure, proportions, motion curves, interaction logic) — no assets copied; all ULARA work is original.

## Zero (learnwithzero.com) — tactile chunky buttons
Measured on their marketing pages (buttons/inputs/cards):
- Primary button: radius full pill; height ~48–52px; padding-x ~22–26px; font-weight 700–800.
- Chunky press recipe: ~3px bottom inset shadow (solid darker tone), 1px ring around, soft drop shadow (0 10–16px -10px, ~15–20% alpha). Press: translateY(2px)+inset shrinks to ~1px. Release ~150–250ms with a slight overshoot.
- Chips: pill, 32–36px height, 1px ring, small inset bottom shadow; selected = ink fill.
- Cards: radius 16–24px, 1px hairline border + soft ambient shadow (never heavy).

**Mapping:** → `--w-press-primary/accent/quiet`, `--w-press-down`, `--w-press-travel: 2px`, `--w-r-pill` buttons, `--w-r-lg` cards, `--w-shadow-1/2`. Press release easing → `--w-ease-spring` (press release ONLY).

## Headspace — calm rhythm, states
- Generous section padding (~96–128px desktop), soft warm neutrals, one accent used sparingly.
- Easing: mostly ease-out cubic-bezier(0.22,1,0.36,1)-like curves, 200–400ms; modals 300–420ms; nothing bounces except playful press moments.
- States: every hover/press is subtle (lift 1–2px, shadow deepen), never colour jumps.
- Toggle/segmented: animated thumb (transform 200–260ms ease-out).

**Mapping:** → `--w-ease-out` family, `--w-dur-*` ladder, `--w-s7–s10` section rhythm, hover lift 1px on fine pointers only.

## Khan Academy — calm dense lists/tables
- List rows ~44–56px min height, hairline dividers, strong table headers (small caps, muted), zebra rarely; hover = paper-2 tint.
- Data density with breathing room: 12–16px cell padding, 13–14px body.

**Mapping:** → table recipe: rows min 48px, `--w-line` hairlines, hover `--w-paper-2`; header caption-size `--w-ink-3`; sticky key column on desktop; labelled cards below 640px.

## Stripe / Linear / Vercel — control craft & shell
- Focus ring: 2–3px solid + 2px offset, single global style.
- Command palette: 300–400ms scale+fade entry, list filtering instant (<90ms).
- Route transitions: content crossfade 150–260ms; sidebars persistent, content region animates only.
- Perceived speed: skeletons shaped like content, 160–420ms shimmer.

**Mapping:** → `--w-ring` (3px paper + 5px royal double ring), command palette entry `--w-dur-base`+`--w-ease-out`, page transitions crossfade+8px rise, skeleton shimmer `--w-dur-slow`.

## Decisions for lane 1 (contract-faithful)
1. All old shared tokens get aliased to `--w-*` (P1) so lanes 2/3 recolour instantly on merge.
2. Buttons become tactile: rest `--w-press-*`, hover +1px lift (fine pointer), active translateY(2px) + `--w-press-down`, release `--w-ease-spring`.
3. `--t-*`, `--ease*`, `--motion-*` families alias to the ONE motion family (durations collapse to instant/fast/base/slow/scene).
4. Shadows `--elev-*`/`--shadow-*` alias to `--w-shadow-1/2/3`; radius `--radius-*`/`--r-*` alias to the `--w-r-*` ladder.
