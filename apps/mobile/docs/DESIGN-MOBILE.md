# DESIGN-MOBILE — the mobile design law (r396)

The app's one grammar. Every screen is built from these seats; a screen that
invents its own recipe is a bug, not a style choice. Laws are binding on new
work and on review. Where a law and a screen disagree, the law wins and the
screen is re-keyed.

**Sources of truth, in order:** `shared/design-tokens.json` → the generated
`src/design/tokens.generated.ts` → `src/design/{semantic,type,theme}.ts` →
`src/motion/**` + `src/haptics.ts` → `src/components/ui/**`. `CONTRACTS.md`
describes how to *use* them; this file describes *what they are*.

---

## 1. Colour roles

| role | seat | rule |
|---|---|---|
| page ground | `palette.bg` | cream `#FBF6EC` light · night indigo `#14122B` dark. Never a literal. |
| card / sheet | `palette.surface` | one surface step + a hairline frame + the canon shadow tier. |
| sunken well | `palette.surfaceHover` | inset fields, progress tracks. |
| ink | `text` / `textSecondary` / `textMuted` / `textFaint` | four tiers; body copy never below `textMuted`. |
| accent | `palette.accent` | ONE accented element per screen. Indigo light, cream dark. It is the brand action, not decoration. |
| reward | `palette.gold` (`goldInk` for text) | the amber signal — mastery, milestones. One per screen at most. |
| feedback | `statusTones.*` (`fill`/`soft`/`ink`) | success mint · warning yellow · danger rose · info sky · social lavender. Feedback is never an accent. |

**Contrast (measured, `src/design/contrast.test.ts`):** body text ≥ 4.5:1 on
`bg`, `surface` and `surfaceHover`; icons and UI strokes ≥ 3:1; chip text rides
`deep` in light and `ink` in dark. The suite computes WCAG relative luminance
from the **generated** tokens, so a token change that breaks AA fails the gate.
One honest near-miss stays pinned: canon gold ink on the cream *ground* is
4.41:1 — gold text is painted on cards (4.75:1), on paper it is an
icon/fill tier only.

**Shadows:** depth = surface step + hairline + the soft shadow tier
(`Card`). Gradients are not used. (This re-keys the retired "no shadows" line:
the r369 identity and the web canon both carry a soft shadow tier; the web
sheet — `frontend/src/styles/tokens/tokens.css` `--shadow-*` and `DESIGN.md` —
is the product canon, and mobile follows it.)

**Theme:** light/dark/system; the preference is persisted and synced to the
server (`PUT /me/theme`). The status bar and the Android navigation bar are
derived from the *effective* theme, never the device scheme.

---

## 2. Type

| variant | size / line-height | face |
|---|---|---|
| display | 40 / 46 | Baloo Bhaijaan 2 (brand moments only) |
| h1 | 32 / 40 | Readex Pro Bold |
| h2 | 26 / 32 | Readex Pro SemiBold |
| h3 | 21 / 28 | Readex Pro SemiBold |
| h4 | 18 / 24 | Readex Pro SemiBold |
| bodyLg | 16 / 24 | Readex Pro Regular |
| body | 14 / 21 | Readex Pro Regular (≥1.5 leading floor) |
| sm | 12 / 18 | Readex Pro Regular |
| xs | 11 / 16 | Readex Pro Regular |
| mono | 14 / 20 · monoSm 11 / 16 | Geist Mono (drafting labels, codes, LTR islands) |

Laws:
- Hierarchy is weight + size rung. **No tracking, no uppercase** (Arabic).
- Arabic line-height floor `max(designed, 1.35 × size)`; body keeps ≥1.5.
- **Dynamic Type 1.0 → 2.0 must not clip.** `allowFontScaling` stays ON; the
  line box follows the scale (`scaleLineHeight`); containers are `minHeight`,
  **never fixed height** (the r396 Button fix). Cap `maxFontSizeMultiplier`
  only where overflow is catastrophic (tab labels: 1.25).
- Numbers go through `src/lib/format.ts` (`latn`/`num`/`pct`/`dateTime`).
  Never `Intl` number formatting on Hermes. The Arabic-Indic opt-in flips live.
- LTR islands (emails, URLs, codes) get `ltrText`; never hand-insert bidi marks.

---

## 3. Space, radius, elevation

- Spacing ladder from the generated tokens: 2 · 4 · 6 · 8 · 10 · 12 · 16 · 20 ·
  24 · 32 · 40 · 48 · 56 · 72 · 96 … Never a raw number.
- Radius ladder: xs 8 · sm 10 · md 14 · lg 18 · xl 22 · 2xl 28 · 3xl 36 · full.
  Cards `xl`, sheets `2xl` top corners, actions `full` (pill).
- Screen rhythm: 20 horizontal padding, 16 gap between blocks, 24 bottom inset
  clearance. Content caps at 640 on wide screens.
- Elevation: three tiers only — page, card/sheet, popover/modal.

---

## 4. Icons

Lucide only, through the DS (`lucide-react-native`, size 18–22 in rows, 22–24
in chrome). Directional glyphs mirror in RTL (back = `ArrowRight`). An icon-only
control always carries `accessibilityLabel`. The brand mark comes from
`src/brand` — one geometry, never redrawn per screen.

---

## 5. States — every data screen has five

| state | seat | law |
|---|---|---|
| loading | `SkeletonList` / `Skeleton` | shape matches the final layout; bones hidden from screen readers; no layout shift when content lands |
| empty | `EmptyState` (+ `room` art, one action) | teaches the next step; never a blank page |
| error | `ErrorState` (+ retry, optional report) | `role="alert"`, polite live region, one recovery |
| offline | cached data + `OfflineBanner`, or `OfflineState` when the cache is empty | honest line; reads keep working, writes are blocked with a reason |
| partial/simulated | `SimulatedBadge`, «قيد التطوير» | never presented as real |

Pull-to-refresh only where data is remote. A first load never shows the empty
state while it is still resolving.

---

## 6. Motion grammar

One set, from `src/motion/**` (never a hand-rolled timing):

| moment | motion | reduced motion |
|---|---|---|
| press | scale 0.98 + opacity 0.9, spring `snappy` | no scale; opacity only |
| content enter | fade + rise, 240 ms, `ds` ease | opacity only |
| exit | 150 ms (always faster than the entry) | opacity only |
| list item | staggered 60 ms steps, entrance once per mount | none |
| sheet | spring, `durationNav` 240 ms | 90 ms |
| screen | the platform's stack animation (RTL-aware) | platform default |
| number | `CountUp` 700 ms | final value instantly |
| progress ring | paint-property arc, `durations.slow` | value instantly |
| skeleton | one 1400 ms sweep + 300 ms pause | static bones |

Rules: animate **transform/opacity only** (the ring's `strokeDashoffset` is a
paint property, not layout). Nothing loops forever except the two honest busy
signals. Entrance animations never replay on re-render. `useReduceMotion()`
consults both the OS setting and the app's own preference.

---

## 7. Haptic grammar

`src/haptics.ts` is the only door (kill-switch + 60 ms global floor + per-kind
cooldown; web = no-op). Fires on:

| moment | call |
|---|---|
| tab / segment change | `selection()` |
| a committed primary action | `impact("light")` |
| threshold crossed (pull-to-refresh arming, long-press arming) | `impact("medium")` |
| destructive confirm | `impact("heavy")` then `notify("warning")` on cancel |
| completed milestone / submit success | `notify("success")` |
| failed validation / failure | `notify("error")` |

**Never on every press**, never in a loop, never without the system setting
being honoured (the module reads the persisted preference; the OS silent mode
is respected by the platform engine).

---

## 8. Sheets

Root provider (`RootSheetModalProvider`) → `AppSheet`: detents sm/md/lg/full,
grabber, backdrop dismiss, `keyboardBehavior="interactive"`,
`enablePanDownToClose`, labelled title, close seat ≥44 dp, Android back
dismisses (never a trapped modal). A sheet never contains an unlabelled icon
button and never scrolls inside a screen's ScrollView.

---

## 9. Touch, focus, announcement

- Floors: every pressable ≥44×44 dp (`touchFloor`); rows scale with text size
  (`scaledTouchFloor()`); `hitSlop` may extend a small glyph, never replace it.
  Pinned by `src/test/target-size.test.tsx` over every route.
- Every pressable has `accessibilityRole` + a name; inputs have labels;
  images have labels. Pinned by `src/test/a11y-labels.test.tsx`.
- Errors, offline notices and connectivity changes are `role="alert"` with a
  polite live region. Focus returns to the invoking control when a sheet closes.
- Colour is never the only signal: status chips carry the word.

---

## 10. RTL and Arabic craft

The app is force-RTL. Layouts use logical flow (`row` starts at the right
edge), `start`/`end` for absolute seats, `paddingStart/End` for asymmetry.
Back arrows and progress points mirror. Numerals follow §2. Copy is plain
Arabic: short, specific, no slogans. «محاكاة» and «قيد التطوير» stay exactly
where the product simulates. The descriptor «نظام تشغيل الجامعة» and the unit
«نقطة إتقان» are pinned.

---

## 11. Wide screens

`supportsTablet: true`, `orientation: "default"`. Content caps at 640 and
centres; the tab row caps with it. Landscape phones get the same column. A
width-class side rail and master–detail panes are proposals (`r396/PROPOSALS.md`)
because they need a router-level layout switch, not a style tweak.

---

## 12. The gallery

`app/dev-gallery.tsx` renders every primitive × state × theme on demand,
guarded: it only renders in a development build or when
`EXPO_PUBLIC_SHOW_GALLERY=1`, is linked from nowhere, and shows an honest
"not available in this build" state otherwise. Use it when reviewing a
primitive, not a hand-built screen.
