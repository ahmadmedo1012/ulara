# r410 — THE WORLD-CLASS PASS · ROUND A (colors + typography)

Direct work on `main` (the four life lanes are merged; this round is the
deep/broad excellence pass the owner directed). Two waves, every ratio
measured with the WCAG 2.1 relative-luminance script before any edit.

## Wave 1 — colors: the dark-mode amber trap closes (7 P1-level defects)

**The law this wave enforces:** the world contract's own documented rule
(`world-contract.css` §signals) — text ON the amber fill rides the
THEME-STABLE constant `--w-ink-on-amber`, because `--w-ink` flips to cream
in dark and measures **1.73:1** on the amber fill (invisible). The r401
integrator re-keyed `:root` (world-aliases.css) but the `.has-shell`
bridge (student/world.css) still forced the old flipping values on every
authenticated page — this wave converges bridge = aliases = ONE truth.

Measured before → after (all computed, script-verified):

| Seat | Before (L/D) | After (L/D) |
| --- | --- | --- |
| `.has-shell` --accent-fg / --text-on-accent / --accent-hover-fg | 7.43 / **1.73** | 7.43 / 8.37 |
| `.has-shell` --accent-strong (chapter rows, ~17 text consumers) | **3.88** on paper / **3.49** on amber-soft | 6.14 / 5.52 |
| `.topbar-notif-badge` (forces deleted; owner pair wins) | 7.43 / **1.73** | 7.43 / 8.37 |
| progress-tile labels (2b) | 7.43 / **1.73** | 7.43 / 8.37 |
| `.w369-btn-primary` + owner-route twins | 7.43 / **1.73** | 7.43 / 8.37 |
| `.w369-footer-tile` dark twin (round2c) | 12.6 / **1.11** | 12.6 / 14.46 |
| `.btn.gold` / `.btn.success` / `.btn.danger` (fixes-round2 literals retired) | 5.04 / **3.23** · 3.6 / **3.11** · 5.9 / **2.63** | one recipe each, controls.css: gold≡accent 7.43/8.37 · success 6.9/9.9 · danger 5.22/6.1 |
| `.mk-loader-count` (owner seat re-keyed to --accent-strong) | **2.23** (signal amber) | 6.14 / 8.28 |
| badges #7A4304/#9E2424/#F5A5A4 → contract twins | 7.41 / 2.08† | 6.14 / 8.28 (amber) · 6.72 / 5.82 (danger) |
| chart series: --chart-6 / --chart-7 | 2.23† / ≡chart-2 | 4.11 / 5.20 (non-text ≥3:1) · --w-ink distinct |
| admin students-search focus ring (2.4.11) | **2.07** (1px amber) | 6.93 / 7.52 (--w-ring on the wrapper) |

† = failed the applicable 3:1/4.5:1 bar in at least one theme.

**New contract rung (additive):** `--w-danger-text` (#9E2F2F light /
#F0807F dark) — completes the signal-tier pattern the contract already set
for amber/ok; retires the last probe literals in the fix sheets.

**Ratchet (stylelint-gate, axes only go DOWN):**
`!important` **140 → 119** · raw hex **40 → 30** · stylelint errors 0 ·
check-colors --strict PASS (42 → 32 suppressed lines).

## Wave 2 — typography: the Arabic-shaping laws become load-bearing

- **Latin digits everywhere (the platform law):** the last three
  hardcoded Arabic-Indic strings ride the ONE formatter family —
  MatrixPage «مُتقن (80٪+)» · DashboardPage «(80٪)» · MasteryPathMap
  «من 20». formatDate + the relative-time fallback now PIN
  `-u-nu-latn` (formatTime always did) — the law no longer depends on
  CLDR defaults surviving an ICU update.
- **letter-spacing on Arabic is zero, everywhere:** 7 live seats that
  tracked Arabic text (auth meta on every auth sheet, page eyebrows on
  every student page, mobile table labels, breadcrumbs, teacher hero
  date, taste kicker, cell sub-lines) — tracking breaks the cursive
  joins; the mono voice stays in family/size only.
- **Preload honesty:** the heading preload re-pins
  reem-kufi-arabic-**700** → **600** — every h1–h6 renders at
  --fw-semibold 600; the R322 §7-4 note documented this re-pin, the href
  never followed it (assets.test now enforces the 600 face + asserts the
  700 face is NOT preloaded).
- **The 13px Arabic floor reaches the world landing:** «محاضرتك الآن»
  and the skin/ring micro-labels 11px → 13px; hero chips 12px → 13px;
  the `/app` flow demo mounts outside the 16px w2-root where its rem
  sizes read **5.73px @1440** — the whole flow family converts to px
  floors (13px Arabic, 12px digits-only, 16px values).
- **Display leading unifies on the documented floor:** 1.16 light (below
  its own "1.28 proven-safe" comment) / 1.30 dark → **1.28 both**.
- **Token honesty:** --fw-black 800 → 700 (the comment already said "no
  true 800 anywhere"); bottom-nav-label 0.6875rem → --fs-xxs (kills the
  latent layer-order trap that kept every phone nav label one reorder
  away from 11px); chart FALLBACK.chartText/surface1 mirror the shipped
  tokens.

## Gates (combined tree, both waves)

tsc 0 errors · vite build ✓ 2.18s · stylelint ratchet DOWN (140→119
!important · 64 z-index · 40→30 rawHex) · check-colors --strict PASS ·
vitest 3334/3334 (assets.test re-pinned to the 600 face) — recorded in the
commit messages.

## Deliberately NOT touched this wave

- The z-index axis (64, at ceiling) — needs the r369 ladder audit (D8 in
  the navigation wave's notes); scheduled next wave with the nav fixes.
- tokens.css's superseded crimson canon (armed-but-overridden) — big
  deletion, separate commit after the nav/responsive waves land.
- Amiri 208KB editorial face subsetting — perf wave (needs measurement
  against the 25KB/surface budget before touching font loading again.

## Wave 3 — navigation (15 defects, from the parallel agent audit)

(1) the public footer's «حمّل التطبيق» linked `/app-download`, a route that
has never existed — every guest hit the 404 sheet (re-pointed to `/app`);
(2) compact density shrunk rail rows to 38px below the 44px touch floor on
every touch device — now fine-pointer-only; (3) the hide-on-scroll dock got
its missing `.is-hidden` rule (the hook toggled a class no stylesheet
defined); (4) the active rail/dock rows painted TWO markers (amber
travelling pill + legacy crimson tick) — the r404 kill lost the specificity
war to r397-identity's re-assertions; same-seat kills now match; (5) Escape
on public pages yanked focus to the burger from any form field — the
listener now registers only while the menu is open; the aria-modal w2-menu
sheet mounts the platform's `useFocusTrap` (Tab was uncontained, users
tabbed behind the scrim); the topbar gains the banner landmark (explicit
role — it must stay sticky inside the scroll container); (6) the search
pill's dropdown clipped every row past ~8 while aria-activedescendant
pointed at them — it now scrolls + scrollIntoView; Tab dismisses it;
(7) the «المزيد» trigger drops aria-haspopup (announced a menu that never
appeared — the drawer is a nav); (8) raw `<a href>` footer links → SPA
`<Link>`s (full-reload + theme flash); «المجتمع» retired from the public
footer (STUDENT-gated, outside the documented guest-bounce list); (9) the
rail's world/shell.css z-write (200) retired — it outranked every anchored
dropdown; base.css's documented rung owns it; (10) the CTA hover nudge is
direction-aware (`--motion-direction`); six hover washes gained the R319
fine-pointer guard.

## Wave 4 — responsive (from the second parallel agent audit)

- **`/experience` P0:** the spreads had NO 16px re-anchor (unlike the w2
  world) — every rem clamp rode the fluid root and the micro-type read
  **4–7px on phones** («مطبوعة» 5.5px @390). Re-anchored
  `html:has(.exp-root)`, then floored every text seat: Arabic 13px /
  Latin-mono numerals 11px.
- **Buttons:** `block-size: 40/48px` → `min-block-size` (pixel-identical at
  rest; 200–300% text zoom no longer clips) + the label-wrap band widens
  420→640 (two long CTAs in an action row overflowed UNREACHABLE at
  421–640 under `.content { overflow-x: clip }`).
- **Six fixed-height controls → min-*:** admin input 36px, pdf pill 32/44,
  page-number input 28, pdf search 32, topbar search 44 — all clipped at
  200% text-only zoom.
- **PDF viewer on tablets:** the 44px touch law now applies at
  `@media (pointer: coarse)` (iPad/Android tablets held 32px targets in the
  641–1024 band).
- **Topbar:** min-height + `env(safe-area-inset-top)` — it was the only
  chrome seat with no notch inset (landscape cutouts).
- **280px:** two grid overflows fixed (`ll-grid` 300px floor →
  `min(100%, 260px)`; campus-city-row name track capped at 40vw with
  ellipsis).
- **Sticky CTA + demo credential:** min-height (was fixed 56px, clipped at
  200%); the credential's inert `overflow-wrap` under `nowrap` → ellipsis.

## The push credential

The owner-sent GitHub PAT arrives masked by the IM gateway (literal `xxx`
run inside the token; API answers 401 Bad credentials). All four commits
are validated locally (gates below) and will push the moment a usable
token lands.

