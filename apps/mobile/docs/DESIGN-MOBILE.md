# DESIGN-MOBILE: the native design law

The app's one grammar. Every screen is built from these seats; a screen that
invents its own recipe is a bug, not a style choice. Laws are binding on new
work and on review. Where a law and a screen disagree, the law wins and the
screen is re-keyed.

**Sources of truth:** [`shared/design-tokens.json`](../../../shared/design-tokens.json)
for the palette, the generated `src/design/tokens.generated.ts`, then the
runtime bindings in `src/design/tokens.ts`, `src/design/semantic.ts` and
`src/design/theme.tsx`. Use `src/brand/world.ts`, `src/design/fonts.ts` and
`src/components/ui/text.tsx` for native typography. `src/motion/**`,
`src/haptics.ts` and `src/components/ui/**` own runtime behavior. See
[`CONTRACTS.md`](CONTRACTS.md) for usage.

---

## 1. Colour roles

| role | seat | rule |
|---|---|---|
| page ground | `palette.bg` | white `#FFFFFF` in light, Petrol `#052424` in dark. Use the token. |
| card / sheet | `palette.surface` | Use the semantic surface and the primitive's separation rule. |
| sunken well | `palette.surfaceHover` | Inset fields and progress tracks. |
| ink | `text` / `textSecondary` / `textMuted` / `textFaint` | Readable text tiers on the current ground. |
| accent | `palette.accent` | Lime `#ABFF02` in both themes for primary action, paired with Petrol `accentFg`. Use `accentInk`, not the fill, for text and small indicators on the theme ground. |
| legacy reward seat | `palette.gold` / `goldInk` | Historical names, not a second amber brand accent. Use the ink role for text. |
| feedback | `statusTones` or the `semanticColorsFor` seats | Use the semantic success, warning, danger and information tones with text or an icon. Warning/feedback tint is not the Lime action. |

The web alias `--w-amber` names an old action seat and resolves to Lime today.
It does not define a native color or a warning tone. The shared generation
check and `src/design/web-parity.test.ts` pin that separation.

**Contrast gate (`src/design/contrast.test.ts`):** body text and status-chip
text ≥ 4.5:1; status icons and the accent indicator seat ≥ 3:1. The test uses
the runtime palette and checks `goldInk` on both card and page grounds.

**Shadows:** depth = surface step + hairline + the soft shadow tier
(`Card`). Gradients are not used. (This re-keys the retired "no shadows" line:
the r369 identity and the web canon both carry a soft shadow tier; the web
sheet — `frontend/src/styles/tokens/tokens.css` `--shadow-*` and `DESIGN.md` —
is the product canon, and mobile follows it.)

**Theme:** light/dark/system (a fresh install defaults to system; a stored choice always wins); the preference is persisted and synced to the
server (`PUT /me/theme`). The status bar and the Android navigation bar are
derived from the *effective* theme, never the device scheme.

---

## 2. Type

| variant | size / line-height | face |
|---|---|---|
| display | 44 / 57 | IBM Plex Sans Arabic, display weight |
| h1 | 34 / 44 | IBM Plex Sans Arabic, display weight |
| h2 | 28 / 38 | IBM Plex Sans Arabic, display weight |
| h3 | 28 / 39 | IBM Plex Sans Arabic, display weight |
| h4 | 22 / 32 | IBM Plex Sans Arabic, display weight |
| bodyLg | 19 / 32 | IBM Plex Sans Arabic |
| body | 16 / 29 | IBM Plex Sans Arabic |
| sm | 13 / 22 | IBM Plex Sans Arabic |
| xs | 12 / 18 | IBM Plex Sans Arabic, metadata only |
| mono | 16 / 24 · monoSm 12 / 18 | Geist Mono for Latin drafting labels, codes and LTR islands |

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
`enablePanDownToClose`, labelled title, close seat ≥48 dp, Android back
dismisses (never a trapped modal). A sheet never contains an unlabelled icon
button and never scrolls inside a screen's ScrollView.

---

## 9. Touch, focus, announcement

- Floors: every pressable ≥48×48 dp (`touchFloor`); rows scale with text size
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

`supportsTablet: true`, `orientation: "default"`.

**One reading column, one number.** `src/design/layout.ts` owns
`CONTENT_MAX_WIDTH = 640` (≈66 Arabic characters at the 14px body rung — the
point where the eye loses the line on a return sweep) and the width classes:

| class | width | what it is |
|---|---|---|
| `compact` | < 600 | phones, portrait split-screen halves |
| `medium` | 600–839 | foldables unfolded, landscape phones, small tablets |
| `expanded` | ≥ 840 | tablets, iPad |

Every shell reads `contentColumn` — `LargeTitleScreen`, `Screen`, `DataList`,
the sheet content and the tab row — so a card, a list and a sheet all stop at
the same measure and no screen can carry its own number. It is a MAXIMUM
(`width: 100%` + `maxWidth`), so below 640 the layout is pixel-identical to
the phone build. `layoutClassFor(width)` is pure and unit-tested; a first
frame that has not measured is `compact`, never a tablet.

`src/test/design-law.test.ts` holds the single declaration: a second
`CONTENT_MAX_WIDTH` export, or a raw `maxWidth: 640`, fails CI.

A width-class **side rail** (shipped in phase APP: `expanded` windows, >= 840 dp, get `RoleSideRail` on the start edge through the navigator's `tabBarPosition`; compact and medium keep the bottom bar). **Master–detail panes** remain a proposal
(`r396/PROPOSALS.md`): they need a router-level layout switch (the bar is
mounted by the navigator's `tabBar` slot), not a style tweak, and none of it
can be verified from a sandbox with no emulator.

---

## 12. The gallery

`app/dev-gallery.tsx` renders every primitive × state × theme on demand,
guarded: it only renders in a development build or when
`EXPO_PUBLIC_SHOW_GALLERY=1`, is linked from nowhere, and shows an honest
"not available in this build" state otherwise. Use it when reviewing a
primitive, not a hand-built screen.

---

## 13. The static law (what a machine checks)

`src/test/design-law.test.ts` reads the real source tree — every bundled
`.ts/.tsx` under `app/` and `src/`, comments stripped, tests and the
generated token file excluded — and fails on the shapes this document
retires:

| rule | why it is law | documented exceptions |
|---|---|---|
| no raw hex colour | the palette is the only paint source | the brand mark's own printed inks; the illustration layer's per-theme palette; iOS `shadowColor` on the one DS surface |
| no physical `marginLeft/Right`, `paddingLeft/Right` | RTL runs on logical start/end | the field's physically-left adornment pair; the LTR media timeline |
| no ad-hoc `shadow*` | one surface owns the shadow | `surfaces.tsx` |
| no gradient | one shimmer exists | `Skeleton.tsx` |
| no `console.*` | no debug output ships | one rehydrate warning in `theme.tsx` |
| one reading-column number | see §11 | none |

Every exception names its file and its reason, and a test asserts each one
still earns its place — a file that stops needing its exception fails until
the allowlist shrinks. That is the difference between a rule and a habit.

## 14. Phase APP changes (touch floor and theme default)

- `touchFloor` is 48 (shared token, Material default target size; Apple's 44 pt is cleared by it). Every literal
  `minHeight/minWidth` under 48 and every inline 44x44 box is a `touchFloor` reference; `design-law.test.ts`
  forbids the old shapes, `target-size.test.tsx` holds the declared boxes to 48.
- A fresh install follows the device theme (`system`).
