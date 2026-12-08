# LIFE-LANE2-FINAL

Marker: **LIFE-LANE2-FINAL**
Branch: `life/2-public-living` (base `origin/main` @ `3b0b4ac9`; code tip
`87f86336`, docs = the commit carrying this file). Lane: 2 — PUBLIC SITE +
BRAND. Status: **Converged** (tasks.md 0 unchecked, analyze = no conflicts).

## What changed visibly (per surface)
- **Landing `/`** — the scroll story now breathes: word-kinetic Arabic headline
  (Intl.Segmenter, shaping intact, aria-safe), magnetic primary CTA (fine
  pointers), hero art rebuilt as THREE depth layers with desynced drift phases
  (26/19/14s) + pointer parallax ≤ `--life-parallax-near`; every reveal settles
  on the real gentle spring; the ribbon draws itself; the FAQ accordion, sticky
  CTA and step dots answer with snappy physics; the skip-arrow invites 3 times
  then rests.
- **Product windows** — the five real screens DO things: the term ring draws to
  45%, the course bar fills to 62% while the current lecture "plays", the exam
  timer breathes, the pending grade counts up and stamps lively, an admin
  notification slides in, holds and exits; KPIs count up from fixture numbers
  with the one formatter; the tab hand-off never shows an empty shell (blocks
  stagger into a held shell).
- **Illustrations** — all 16 state scenes carry 1–3 living parts (breathe,
  sway, drift, dash march, draw-once checks, lively stamps, staggered blinks),
  IO-gated per scene; empty-state scenes lean toward their CTA.
- **Auth** — the card arrives once, the side-panel art drifts as the surface's
  ONE ambient group, inputs bloom, invalid fields get ONE gentle nudge, the
  demo table staggers in; register steps slide directionally.
- **/app** — opens with a phone mockup playing the real student flow in pure
  HTML/CSS (dashboard → course fill → completion toast).
- **/__brand** — gains a live motion exhibit: the three contract springs race
  via the WAAPI engine, the ambient band breathes, the magnetic pull is
  demonstrable.
- **/__plates** — gains «الأنماط الحية»: a cursor-reactive dot field through
  ONE CSS mask (zero per-dot JS), a drifting ribbon/arc divider, a
  seamless-ground sample — each with its token spec; the catalogue's cold-load
  reflow (910→1200px) was measured and killed.
- **Inner pages** — the reveal engine arms every public page (late-mount safe),
  p369 reveals re-curved to springs, heads reveal only below the fold.
- **Edge pages** — 404/403/500/maintenance arrive once and stagger in; scenes
  lean toward the way-home CTA.

## Before → after (measured)
| Metric | Before (main `3b0b4ac9`) | After (tip) | Budget |
|---|---|---|---|
| Landing/eager JS (index chunk, gz) | 42,989 B | 44,727 B (**+1.7 KB**) | ≤ +25 KB ✓ |
| Eager CSS (index, gz) | 94,619 B | 97,530 B (+2.9 KB) | — ✓ |
| AuthPage.css (lazy, gz) | 2,084 B | 3,394 B (+1.3 KB) | ✓ |
| BrandPage.js (lazy, gz) | 4,614 B | 5,636 B (+1.0 KB) | ✓ |
| Springs on public surfaces | 1 (press-release only) | 3 (gentle/snappy/lively everywhere) | contract |
| Ambient groups per viewport | 0 | ≤ 2, IO+tab+RM gated | contract |
| Full vitest suite | 3314 green | **3314 green** (282 files) | green |
| Gates (motion-tokens / raw-css / colors) | PASS | **PASS** (0 violations) | PASS |
| CLS: plates gallery cold-load | 910→1200px reflow | **stable 1200 first paint** | CLS ≤ 0.05 |
| Dark ground (data-theme=dark) | — | RGB(20,17,38) = #141126 measured | canon ✓ |

## Fresh-eyes scores (5 rounds; forensics + vision, fixes between rounds)
Round 1 ranked 10 defects → fixed: springs, hand-off, fade, balance, ambient
budget, plates baseline; disproven: "dark hero" (capture artifact). Round 3
caught the plates reflow (real CLS defect) → fixed. Round 4: only 390 hero
physics-feel 8.5 remained (capture started post-entrance) → t=0 capture
landed. **Round 5 FINAL GATE: every dimension ≥9/10 across all scored
surfaces** (landing light/dark, product windows + hand-off, 390 hero, auth,
404, plates, filmstrips). Honest notes: word-spring entrance completes behind
the loader swap (LCP-safe; engine + hand-off pixel-verified); the window-body
fade is a documented safety net (no current screen overflows it).

## GATE-NOTES / REQUESTS summary
`GATE-NOTES.md`: no gate files touched; no baselines regenerated (changed
cells listed); motion/raw-css/colors PASS locally at tip; one build incident
(`b0218967`) fixed immediately (`9d7f6058`) and disclosed. `REQUESTS.md`: 7
items — shared `useLifeGate`, pointerLife release event (lane 1), 404/auth-390
static composition + hero fold band (lane 1/owner), tanween owner ruling,
real-hardware feel test.

## Honest remaining items
1. The 4×-CPU p95-frame budget was NOT measured on real hardware here — the
   sandbox rasterises in software; evidence used is relative (frame diffs,
   long-frame absence by construction, compositor-only static analysis).
2. Real-phone feel (60fps swipe, magnet feel, ambient presence at 120Hz) is
   owner-only.
3. The word-spring entrance is invisible at reload (completes behind the
   loader) — first-visit cold navigations show it; a longer splash hold would
   expose it and is an owner taste call.
4. Drift visibility in short captures is subtle by design (14–26s loops); a
   longer screen-recording would show it better.

## The 5 screens to open first
1. `/` 1440 light → scroll slowly (hero drift → windows ring/count-ups →
   journey ribbon → FAQ spring)
2. `/` 1440 `data-theme=dark` → the same story on ink ground
3. `/` 390 → phone: kinetic headline, window tab rail, sticky CTA
4. `/__brand` → motion exhibit (run the spring race)
5. `/__plates` → «الأنماط الحية» (move the cursor through the dot field)

LIFE-LANE2-FINAL · lane 2 · life round
