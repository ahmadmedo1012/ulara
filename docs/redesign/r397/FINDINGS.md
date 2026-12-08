# ULARA r397 — Findings Registry (`FINDINGS.md`)

> Columns: `ID` | `Severity` (P0–P3) | `Place` | `Evidence` | `Status`
> Lane audits land in `audit-lane-a.md` / `audit-lane-b.md` and are consolidated here on merge.

| ID | Severity | Place | Summary | Evidence | Status |
|---|---|---|---|---|---|
| F-000 | P1 | Identity / `tokens.css` vs `manifest.webmanifest` | Pre-r397 codebase carries split visual identity (`#F2F1EC`/`#282828`/`#2540D9` vs `#FBF6EC`/`#14122B`/`#F29A1F`), both replaced by القرمزي والحبر والورق | `shared/design-tokens.json`, `tokens.css` | fixed (tokens/fonts landed; brand/manifest in P4) |
| F-001 | P1 | `/__design` (16 cells) | `target-24`: interactive button `تحديث` measures `20x26` (< 24px WCAG 2.5.8 floor) | `sweep-full.json` | **fixed & re-measured**: `.r323d .icon-btn` min-44 floor live — Playwright probe reads 44×44 at 390 and 1440 (both theme buttons); the residual axe color-contrast (14 cells) was the `.tab.on`/selected-seat label `--accent` on `--accent-soft` (4.24:1 light / 3.53:1 dark) — fixed in `world.css` to `--accent-strong` (6.82:1 / 13.31:1); sweep re-run on `/__design` + `/student/library`: **P0 0 · P1 0** (`sweep-f001-fix.json`) |
| F-002 | P1 | `/student/lectures/:lectureId` (6 cells) | `axe` `label-content-name-mismatch` (1) | `sweep-full.json` | **closed by measurement**: sweep re-run on `/student/lectures/lecture-1` → P0 0 · P1 0 (only P2 `target-44` ×2; no axe findings) — fixed earlier by the branch's P3 conformance pass (`e3ebd994` five DOM surfaces), evidence `sweep-f002-f003.json` |
| F-003 | P1 | `/settings` (8 cells) | `axe` `label-content-name-mismatch` (8) | `sweep-full.json` | **closed by measurement**: same re-run includes `/settings` → P0 0 · P1 0 (`sweep-f002-f003.json`) |
| F-004 | P1 | `/legal/cookies` (1 cell) | `cls = 0.113 > 0.1` | `sweep-full.json` | **closed by measurement**: PerformanceObserver CLS probe (Playwright, load + 2.5s settle) reads **0.0138 @1440 / 0.0219 @390** — both ≤ 0.1 (well under) |
| F-005 | P2 | App-wide (302 crowded, 78 bounced, 14 fonts) | Baseline `sweep-full.json` P2 density & font readiness findings | `sweep-full.json` | open (round-2 full sweep in flight) |
| F-006 | P2 | Identity / dark accent text seats | Measured in the rebuilt `CONTRAST.md`: night crimson `--accent-ink #E54842` as text on dark cards/sunken/tint reads 4.28:1 / 3.90:1 / 3.83:1 — AA-large only, under the 4.5 normal-text floor; light crimson on sunken `#EAE6DA` = 4.43:1 (AA-large only). Small coloured text must route through the neutral seats until the owner re-keys the night crimson | `docs/redesign/r397/CONTRAST.md`, `tokens.css` | **closed** by the dark `--accent-ink` re-key to `#F06B65` (measured 5.02–6.24:1, commit `ce514e10`); parity export + pin synced to `#F06B65` (verify-parity-export 201/201) |
| F-007 | P2 | Identity / dormant pre-crimson seats | Measured live (Playwright computed-style probe, light+dark on `/`): every VISIBLE seat follows the canon (`--accent #C82924`, `--info/--c-royal-ink #135D94`, `--chart-1 #C82924`, danger/success/gold all canon) — the generated sheets win the cascade. But dormant stale values survive: the whole `--role-accent` table (`#2540D9`/`#8AA0FF`, tokens.css §R359) for authed roles, `unified-parity.css` `--c-royal-ink #2540D9` fallback, the tokens.css print-fallback block `#2540D9` (its own comment says "sync VALUES … when the palette moves again"), and `chartTheme.ts` FALLBACK (`#2540D9`, pinned by `chartTheme.test.tsx` contract — JSDOM-only, never rendered). Syncing them is a global token change → owner decision | `tokens.css`, `unified-parity.css`, `lib/chartTheme.ts` | **closed (F-007 sync)** — owner-authorized (brief §0.2.3b): `tokens.css` role-accent table 14 rows re-keyed (light `#C82924` 4.89:1 · dark `#E54842` 4.76:1, snapshot floor 3.0 held), print-fallback block fully re-synced to `tokens.generated.css` light values (neutrals + 10 family rows + chained seats), `unified-parity.css` `--c-royal-*` mirrored to the generated sky family + dark `--accent-ink` → `#F06B65`, `chartTheme.ts` FALLBACK accent/chart1 → `#C82924` with the pinned `chartTheme.test.tsx` updated deliberately (LEDGER r397). Measured: parity 201/201 · tokens:check PASS · targeted suites 129/129 · frontend 270 files/3201 tests PASS · bundle 872.1/878 PASS · audit `surface-baseline.json` roleAccent re-pinned 48 rows |
| F-008 | P2 | e2e contracts (`r319-shell-states`, `r319-dashboard-material`, `r319-ios-contracts`) | 12 real failures after the D1 fix: stale pre-r397 pins — `PAPER` palette `#FBF6EC`/`#14122B` (both files), retired font pin `Readex Pro` on `.r319s-chip`, stale accent pin (r369 ink `#1E1A3C`/`#EFE9FF`) on the dock active rule | e2e run logs (`/tmp/e2e-r2*`) | **closed** — deliberate contract updates (r397 identity replaced these values by design; invariants kept: opaque theme paper α=1, radius scale, direction inheritance, 4.5:1 active label, 2px accent rule). Measured: full battery **213 passed / 0 failed / 18 skipped** (from 175/38/18 at round start — the D1 document-layer fix recovered the five landing packs). NOTE: 2 of the earlier 16 failures (`r383-check-target`) were a port artifact (the spec hardcodes `localhost:5173`) — green on the documented port |
| F-009 | P3 | e2e env contract | `r383-check-target.e2e.ts` hardcodes `baseURL: 'http://localhost:5173'` while its sibling fixtures honor `ULARA_E2E_BASE_URL` | run log | open (documented: run the battery on 5173; a spec-level env fix is a tests-lane change for the next round) |
| F-010 | P1 | Landing taste band + small signal seats (dark, sweep r2) | `axe` color-contrast P1 ×18: `.w369-taste-station` text **1.11:1** — `var(--ink)` died with the r369 token system (undefined → guaranteed-invalid) so the chips inherited the band's on-accent ink onto their surface grounds (white-on-white in light too, measured); `.w369-taste-read > span` **1.13:1** @320 light; `.sg-flag[data-tone='signal']` / `.sg-kpi-delta[data-tone='signal']` **4.28:1** (`--accent` fill seat as 13px text on dark cards) | tmp probes (`docs/redesign/r376/tmp-axe-debug.mts`, `tmp-station2.mts`, `tmp-axe2.mts`), `sweep-r2-full.json` | **closed** — restored `--ink`/`--paper` aliases at the theme roots (tokens.css, merged into the r393 W2 blocks; the w369 tree does NOT ride inside `.landing`, measured chain `.w369-active > .lenis`) + signal text seats → `--accent-ink` (5.02:1 dark) + `.w369-taste-read` ink seat. Measured: axe probe **0 nodes** across `/` 320/1024/1440 × light/dark and all 7 authed probe cells (was 20 nodes) |
| F-011 | P1 | `/institution/organization` (16 cells, sweep r2) | `target-24`: the view tabs «شجرة»/«قائمة» measure 24×44 / 22×44 — the flex row shrinks the tab boxes under their content (`.inst-tab` had no shrink guard) | `sweep-r2-full.json` | **closed** — `.inst-tab` gains `min-inline-size: 44px` + `flex-shrink: 0` (the 44 convention, matching its `min-block-size`); verified in the round-2 sweep re-run |
| F-012 | P2 | `/__brand` (4 cells) + `/institution/research`/`/institution/quality` (1 each, threshold-flaky) | `cls` 0.11–0.25 (sweep r2/r2c) | `sweep-r2-full.json`, `sweep-r2c-full.json`, `tmp-cls.mts` | **partial** — display faces `optional` + Jomhuria preload fixed `/help` (0.117→0), `/capabilities` (0.143→0), `/__brand` 360 (0.196→0.011). Residual `/__brand` 768+ (0.197, source grows at t≈107ms — the optional-window boundary, not the display swap; internal diagnostic page). The 2 institution cells did NOT reproduce in the attribution probe (0 shifts / ≤0.02 scrollbar micro-shifts) — threshold variance, re-measure in the next round |

## F-013 — sweep findings-class anatomy (lead, measured r2f)

sweep-r2f (P0 0 · P1 7 · P2 470) detail extraction (`results[].findings`):

- **fonts 14** = ALL `/help` cells: `document.fonts.status !== loaded` — the page fetches
  5 late faces (plex-arabic-600, plex-latin-400/600/700, geist-latin) at t≈88–101ms and
  the sweep checks earlier. Measured: status is `loaded` by 100ms; the visible CLS is
  already killed by F-012b's metric fallbacks. P2 by class and INSIDE the R7 budget
  (≤118 with the density work); revisit only if the budget needs it — preloading the
  faces costs 64KB boot against the R9 LCP gate.
- **cls 7** = `/__brand` ×3 (the F-012b documented specimen residual) + `/institution/
  {licenses,research,facilities} @768 ADMIN ×3 (0.18–0.21 — real, NOT threshold noise).
  The institution trio is P4-ROLL-B scope (sweep P1=0 is that wave's exit gate).
- **target-44 39 · bounced 78 · crowded 339** = P4-ROLL-A/B page-family scope (F-005).

## F-014 — the non-gate Playwright projects are mode-specific (lead, measured)

The full `playwright test` run's 47 non-e2e failures are all mode artifacts, NOT
regressions: `[pixel]` = CI-regenerated baselines vs the local renderer (the documented
pixel law); `[flows]` = real-stack walks (tests/r325/flows — need the real API per the
config comment); `[r305]` = 8 failures incl. a literal `0ms` string assertion — the belt
runs against `npm run dev` (playwright.config webServer; unminified) and the preview's
esbuild minifier normalizes `0ms`→`0s`; `[r325]` = same real-stack family. The R1 gate
belt `tests/e2e` is preview-safe: 226/0/18 measured twice against the built preview.
The r305 string pin is green in its CI mode — no assertion changed (the law).

## F-016 — the `ch`-swap-shift class (root cause of the /__brand CLS trio) [2026-12-06]
- **What**: layout-shift on font swap where a MEASURE is set in `ch`. The `ch` unit =
  the advance of "0" in the RENDERED face — Times-twin zero (0.5em) vs IBM Plex Sans
  Arabic zero (0.6em) = exactly the measured +20% container jump (526→630 px on
  `.r323b-lead` at 768, the sweep's /__brand cls trio).
- **Why the F-012b twin calibration could not fix it**: a uniform size-adjust cannot
  match BOTH prose widths (calibrated to 0.3%) AND the zero glyph (needs +20%) — the
  two constraints conflict. Prove this by measurement, not by more calibration.
- **Fix (F-016)**: convert the winning ch rules to `em` (= the webfont's ch exactly,
  font-independent): `brand.css .r323b-page p` 70ch→42em (42em@15px = 630px =
  70ch@Plex byte-identical rendering), `design.css` note 62ch→37.2em. NOTE the
  cascade landmine found on the way: `.r323b-page p` (0,1,1) BEATS `.r323b-lead`
  (0,1,0), so the lead's own `62ch` is dead and the rendered measure has always
  been 70ch — the conversion preserves the rendered result exactly.
- **Measured** (/__brand CLS, dev, 4 widths): before 0.022/0.184/0.154/0.085 →
  after **0.022/0.023/0.020/0.014** — the P1 cls class is under the 0.05 exit floor
  at every width.
- **Residual ch sites (unconverted, unflagged)**: shell.css 32ch, print-docs.css 60ch,
  ds-admin-owner.css 46ch, r359-grammar.css 62ch/34ch, brand.css .r323b-lead 62ch
  (dead). Convert only when a sweep flags their pages (measured-driven).

## Lead visual review — 2026-12-07 (post wave-3 spread commit 7fcd4324)

Measured from `~/ulara-evidence/r397/shots/hero-23-1440x900.png` and `hero-7-1440x900.png`:

- **F-23-glow**: a soft blue/lavender glow blob prints behind the beat-24 card — off-identity for the printmaking system (paper/ink/crimson/gold/split only). Find its source and replace with a print-family treatment (paper field or ink hatch), or remove.
- **F-23-overlay**: the monumental wordmark on beat 24 clips at the plate's right edge and the CTA row (ابدأ دراستك / لي حساب / تطعيل الدليل الكامل) prints on top of the plate art. The frame must keep controls and the mark inside the plate's composition bounds or on their own band.
- **F-8-empty**: beat 8's plate reads as a near-empty crimson card (four tag pills + title, dead field below). Its bespoke figure pose (agent A scope) must fill the field; if the pose alone does not, add hatch/halftone texture per the BeatPlate system.
- These are queued for the next recruitment round; do not self-assign from this file — the lead dispatches.

## Lead visual review — 2026-12-07 (second pass, T2 chapters 4 and 9)

Measured from `~/ulara-evidence/r397/chapters/T2-1440/`:

- **F-4-crude-figure**: beat 4's figure is a plain white tombstone-shaped body with a two-dot smiley face — reads as a placeholder, not the engraved/carved printmaking figure language. Needs the bespoke pose treatment (agent A scope) with hatch shading and crimson misregistration, no soft gray drop shadows.
- **F-4-flat-stacks**: the correction stacks are white parallelograms with soft gray drop shadows — shadows are off-identity (printmaking is flat ink on paper). Replace with hatch/halftone fills and offset ink lines.
- **F-9-empty-frames**: beat 9's three frames print as empty gray outlines — placeholder-grade. Each frame needs its own printmaking content (seal, hatch texture, ghost glyph) or a composed scene; the pink thread line is barely visible and should carry ink weight.
- Both beats are in agent A's assigned set (3/5/6/8–10/12–15/17–21); these rows are acceptance criteria for its report, not new dispatches.

## Lead visual review — 2026-12-07 (third pass, T0 mobile 390px, chapters 3 and 8)

Measured from `~/ulara-evidence/r397/chapters/T0-390/` (current build, this session's capture run):

- **F-mob-header-clip**: the crimson «ابدأ الآن» pill clips at the left viewport edge on 390px in both chapters — RTL overflow in the header/CTA cluster (the row ابدأ/دخول/تخطي/تجربة أولاً/ابدأ الآن does not fit or overflows its container).
- **F-mob-hold-collision**: the floating hold-ring card (متابعة الكتابة / اضغط مطولًا لأقرأ) prints over the plate's bottom edge and over the crimson band mid-frame instead of anchoring in its own clear zone; at the frame's bottom-right a clipped white circle sliver prints — same clipped-control family as the wave-2 fix, so a sibling seat survived.
- **F-mob-copy-duplicate**: on T0 mobile the chapter caption prints twice (plate head + act body). The stamp is supposed to be the one textual voice on the plate; keep the caption in exactly one seat per width.
- All three live in `frontend/src/components/landing/experience/**` — agent A's ownership; they join its acceptance criteria and the next wave's dispatch if A does not reach them.

## Lead visual review — 2026-12-07 (fourth pass, landing dark mode, desktop 1440)

Captured with `scripts/art/fidelity/capture-dark.mjs` (dark theme seeded via the zustand persist key) against the current build:

- **F-dark-landing-pastels (P1, the identity-matching gap):** in dark mode the r369 landing still rides the RETIRED pastel family — `--c-lavender-bg/-deep`/`--c-sky-bg`/`--c-mint-bg` mixed into `--bg` (r369.css `--w369-pastel` seats ~:3686 and the `--w369-tint-*` band tints, dark `::before` ~:3593). The hero prints a deep indigo/violet gradient ground and indigo accent chips — the r397 night canon (HANDOFF §1: ground `#121212`, surfaces `#1D1D1D`→`#2C2C2E`, accents crimson `#E54842`/`#F06B65`, gold hairlines only) is nowhere on the page. The night SCENE band itself (r369 deliberate indigo night) is a separate, recorded design; the DEFECT is the rest of the dark landing inheriting retired-family pastels. Scope: re-seat the r369 dark seats onto the night canon (charcoal grounds, crimson/gold accents, ink-on-charcoal chips). Same family as the `#1E1A3C` mail.ts stray the lead already removed.
- The light-mode hero also prints a soft pink/lavender radial glow behind the phone mockup (same retired family, softer severity in light).
- This is wave-5 dispatch material (a dedicated lane; it touches `styles/landing/r369.css` + section sheets only — no overlap with the running agents).

## Lead visual review — 2026-12-07 (fifth pass, post-agent-A T2 frames)

Measured from agent A's delivered hero frames (`~/ulara-evidence/r397/shots/`):

- **F-4-STILL-OPEN (assignment gap, not A's fault):** beat 4 (جبل التصحيح) still prints the two-dot smiley face on a tombstone-shaped body and the white stacks keep soft gray drop shadows. Beat 4 was never in A's assigned set (3/5/6/8–10/12–15/17–21) because STATE.md recorded it as already-figured — the record was wrong. F-4-crude-figure + F-4-flat-stacks remain open; dispatch in the next wave with beats explicitly named.
- **F-15-act-panel:** on beat 15 (الافتتاح) the act body prints as a huge solid white panel holding the 20-station map, and below it a solid pale-pink demo band (مصفوفة الإتقان الجيّة) — the competing-composition problem the wave-2 close claimed solved, surviving on this beat; the pale pink is also off-family (soft pastel, not a print family). The map card should sit on the paper/ink plate grammar (ink frame, gold stations, hatch ground), and the demo band should print in the family palette.
- **F-15-stamp-clip:** the chapter stamp's title (الافتتاح) clips under the top crop-mark frame on this beat.
- Beat 14's summit map and beat 3's bowed desk DO read as bespoke (A's work verified positive).
