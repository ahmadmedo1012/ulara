# R451 — THE DESIGN-SYSTEM CONTRACT (v2 blue canon)

Binding for every agent styling ULARA from this round on. The canon
re-keyed in `redesign/cemiar-design-system-shell`; nothing else moved.
When this file and the tokens disagree, **the tokens win** (AGENTS.md §6).

## 1 · The one-signal law

- **ROYAL is the single brand accent** — primary actions, active
  navigation, links, focus, chart-1, role identity. Never pick another
  hue for brand moments.
- **Amber is the warning/status family only** (`--warning*`,
  `badge.amber`, `metric.amber`, `btn.gold`, XP/achievement gold).
  It is no longer a brand seat.
- ok/danger unchanged. **No purple anywhere** — the hue family is
  216–226°. No new raw colors outside the token sheets (the color gate
  enforces it).

## 2 · Token sources (import order = cascade truth)

1. `shared/design-tokens.json` → `tokens.generated.css` (spacing, motion,
   raw neutrals) — regenerate with `npm run tokens:build`; check with
   `npm run tokens:check`. Mobile reads the same source.
2. `styles/tokens/tokens.css` — the hand layer + legacy alias seats.
3. **`styles/tokens/world-contract.css` — THE CANON** (`--w-*` names).
   v2 values: light paper `#F0F3F8` / ink `#10192B`; dark theatre
   `#0B101B` / `#141C2C` surfaces / `#E9EEF9` ink; royal
   `#2540D9` light / `#8AA0FF` dark; NEW rungs `--w-royal-deep`
   (hover/text twin) and `--w-ink-on-royal` (labels on royal fills);
   radii `4/6/8/12/16` + pill; cool elevation `--w-shadow-1..3`.
4. `styles/tokens/life-contract.css` — motion (`--life-*`); never
   hand-roll a duration or curve; `transform/opacity` only.
5. `styles/tokens/world-aliases.css` — the unlayered re-key of every
   legacy name onto the contract. Semantic seats:
   `--accent`/`--accent-hover`/`--accent-soft`/`--accent-strong`/
   `--accent-fg`/`--accent-ink` → royal family;
   `--bg`/`--surface`/`--text`/`--border` → paper/ink family;
   `--sidebar-item-active-bg` = royal 14% wash.

Component CSS consumes **semantic seats only** (`--accent`, `--surface`,
`--border`, `--r-md`…). Touch the contract, never a component literal.

## 3 · Radius + elevation register

| seat | value | use |
|---|---|---|
| `--r-xs/--w-r-xs` | 4px | tags, micro-chips |
| `--r-sm/--w-r-sm` | 6px | small controls, nested chips |
| `--r-md/--w-r-md` | 8px | **buttons, inputs, nav rows, icon buttons** |
| `--r-lg/--w-r-lg` | 12px | cards, panels, dropdowns |
| `--r-xl/--w-r-xl` | 16px | sheets, modals, large surfaces |
| `--r-full/--w-r-pill` | 9999px | avatars, status dots, chips, switches, segmented tracks |

Elevation: hairlines carry the rhythm; `--w-shadow-1` lifts cards,
`--w-shadow-2` menus/drawers, `--w-shadow-3` modals. The active sidebar
key carries its own quiet royal lift.

## 4 · The shell grammar

- Sidebar: `.sb-pill` is the ONE painted active seat (travels on the
  snappy spring); labels ride `--w-ink-on-royal` on it. Section labels
  carry a royal tick. Collapse = Ctrl+B, rail radius `--w-r-sm`.
- Topbar: translucent paper glass (`--topbar-bg`), 44px control floor,
  hairline only. XP chip = gold achievement seat.
- Dark hero slabs on app pages ride the deep-band register
  (`--w-deep-1..5`, blue-navy) and are LEGITIMATE in light mode — a
  designed stage, not a theme leak (text on them is cream/paper).
- Atmosphere: `.sheet-grain` paints the royal/sky washes + cool grain.
  Don't re-warm it.

## 5 · Components (what to reach for)

- Buttons: `.btn` (+ `.primary`/`.accent`/`.gold`/`.ghost`/`.outline`),
  `--_btn-wipe` = the INK hover wipe — keep it; it is the hover voice.
- Forms: `.input`, `.icon-btn`, `.chip`, `.segmented`,
  `[role='switch']`; focus = `--state-input-focus-border` + the royal
  halo.
- Data: `.card`, `.badge.<tone>`, `.metric`, `.ul-chart` primitives,
  `.pagination`; chart series 1 = `--chart-1` = royal.
- States: primitives/States.tsx owns empty/loading/error; skeletons use
  `.pat-skeleton`.
- Icons: Lucide only, through `components/Icon.tsx`.

## 6 · Never do (unchanged law)

No raw colors/type/radius/spacing/motion outside the token sheets; no
emojis; no purple; no decorative glass everywhere; Arabic-first
(zero letter-spacing, `1.35×fs` leading floor, Western digits, logical
properties); light+dark+RTL are contract for every shared surface.

## 7 · Verification harness

`scripts-redesign/capture-suite.mjs` — real-API login + SPA-history
capture of the role surfaces × light/dark × 320/390/768/1440 (+1920
edge check). Use it for visual verification of shell-level changes;
the dev proxy (`VITE_API_TARGET`) strips the remote refresh cookie's
Secure attribute so localhost sessions survive rotation.
