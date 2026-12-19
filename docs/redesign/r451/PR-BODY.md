# R451 — the shared design-system + app-shell transformation (v2 blue canon)

Closes the shared-foundation redesign brief. The entire token canon, the
global shell and the shared component register re-key to **ULARA's blue
direction**: cool precision paper in light, a deep blue-navy theatre in
dark, **one royal signal** (`#2540D9` / `#8AA0FF`), the amber family
demoted to warning/status only, a soft-precise radius ladder
(4/6/8/12/16 + pill), and a restrained cool elevation register. No
purple anywhere. Every value is AA-measured (37/37 pairs in
`scripts/contrast-audit.mjs` — table in the contract header).

## What fundamentally changed

1. **The canon (`world-contract.css` v2)** — same names, re-keyed values
   (the R313 "values re-key, names preserved" precedent): paper/ink
   poles, the royal family + two NEW additive rungs (`--w-royal-deep`,
   `--w-ink-on-royal`), radii, shadows, press recipes, the deep-band
   register re-keyed blue-navy, the decorative peach pole → cool
   periwinkle. Amber values preserved verbatim as the warning family.
2. **`world-aliases.css`** — every brand seat (accent family, brand,
   role-accent, chart-1, mark-star, sidebar active wash) reads royal;
   the raw `--r-*` ladder re-keys 1:1 (the zero ladder had stranded
   `--r-md..2xl` at 0px).
3. **The signal sweeps** — 319 brand-amber seats across shell / student
   / world / auth / teacher / admin / landing / public sheets re-pointed
   to the royal rungs; warning, `badge.amber`, `metric.amber`,
   `btn.gold` and the XP gold chip keep amber. Every
   on-accent-fill label seat re-points to the theme-stable
   `--w-ink-on-royal` (≥7.4:1 both themes — the old on-amber ink read
   2.7:1 on royal in light).
4. **The shell** — the sliding sidebar pill is a solid royal key (8px
   corner, quiet royal lift, on-royal ink); shell + splash atmosphere
   re-keyed royal/sky; the light grain tile re-authored cool (the v1
   matrix maxed the red channel and cast warm pink over the paper);
   chrome joins the soft ladder (topbar/search/notification/nav
   surfaces); the XP chip keeps its gold achievement wash.
5. **The public face** — the landing's CTAs, eyebrows, hero mock
   accents and deep-band theatre ride the same royal/blue-navy canon.
6. **Design-system contract** — `docs/redesign/r451/DESIGN-CONTRACT.md`
   documents the token sources, the one-signal law, the radius/elevation
   register, the shell grammar and the verification harness for the
   other two agents.

## Architectural notes

- Nothing was renamed: every token name, class and markup contract
  survives. `tokens.generated.css` / `design-tokens.json` untouched →
  `tokens:check` green; mobile rides its own canon until its track
  adopts the shared source (integration instruction below).
- Dev/preview proxy (`VITE_API_TARGET`) strips the remote refresh
  cookie's `Secure`/`SameSite` attributes on the way through, so a
  localhost session survives refresh rotation against a remote target.
  Production https is unaffected.
- The visual verification harness lives in
  `scripts/redesign/` (real-API login, refresh pinned to the committed
  context session, SPA-history capture across routes × themes ×
  320/390/768/1440 + a 1920 edge run).

## Before / after

Eight evidence pairs (dashboard light/dark, courses, calendar, profile,
schedule, mobile dashboard, drawer, landing) in
`docs/redesign/r451/shots/` — BEFORE is production (main HEAD), AFTER is
this branch, same routes, same harness.

## Responsive + themes

- 320 / 390 / 768 / 1024 / 1440 / 1920 captured light + dark; **0px
  horizontal overflow at 320 and 1920** in both themes (edge-capture).
- RTL is native (logical properties throughout; the drawer, the sidebar
  and the bottom nav verified at 390 RTL).
- Dark is a designed theatre (stepped navy surfaces, luminous royal),
  not an inverted light.

## Test + build results (measured on the branch head)

- `tsc -b --noEmit` ✅ · `eslint --quiet` ✅ · stylelint ratchet ✅
  (rawHex 30→25 down, !important floor held at 111)
- color gate / motion gate / tokens:check / icons gate / raw-css gate ✅
- vitest **3640/3640** ✅ (the two canon pins re-keyed with the design
  system, same seats)
- `vite build` ✅ — bundle census 961.1 KB gz (advisory, no ceiling
  breach)

## Integration instructions for the other agents

- Read `docs/redesign/r451/DESIGN-CONTRACT.md` first; consume semantic
  seats only (`--accent`, `--surface`, `--r-md`…), never raw values.
- Blue = brand; amber = warning/achievement only; no purple, no new
  hues.
- Role-accent is one signal for all roles (identity = mono labels), so
  role-scoped colors are no longer needed.
- Pixel/audit baselines WILL drift by design — re-pin with
  `npm run audit:baseline` after review (the drift is the deliverable).
- Mobile adoption of the shared source (`design-tokens.json` re-key) is
  the mobile track's follow-up; this branch deliberately leaves it
  untouched (`tokens:check` green).
- The zero-trace gate's pre-existing file-content findings on main are
  untouched by this branch (no new leaks introduced; commit messages and
  files stay clean of retired names).
