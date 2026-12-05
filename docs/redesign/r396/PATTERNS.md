# r396 — PATTERNS (what the best apps do, and what ULARA does with it)

A numbered register of transferable patterns. **No product names, no copied
pixels, icons, illustrations, copy or brand marks** — the survey notes lived
outside the repository; only the extracted patterns in our own words live here.
ULARA's own language (calm blueprint/paper, indigo ink, one amber signal, the
plan-sheet art) supplies every drawing.

Decision vocabulary:
- **adopt** — fits this product; implemented or already present and now pinned.
- **adapt** — the idea is right, its usual shape is not; ULARA does a version.
- **reject** — deliberately not done, with the reason.
- **proposal** — wanted, but needs a native-fingerprint change or a device; it
  lives in `PROPOSALS.md`.

"Shipped" points at the r396 commit or the existing seat that carries it.

## A. Structure and navigation (1–10)

| # | pattern | where in ULARA | decision | shipped |
|---|---|---|---|---|
| 1 | A shallow tab bar with ≤5 destinations, everything else behind structure | `src/components/shell/TabBar.tsx` + `roleTabs.ts` — per role (student/teacher/admin/quality/owner) | adopt — already 5 slots, capped content column on tablets | existing (r331/r383), audited |
| 2 | The active tab is a single moving marker, not five underlines | the one accent dot that springs between slots | adapt — a dot, not a pill/lozenge; directional maths mirrored for RTL | existing; pinned by `navigation-stability.test.tsx` |
| 3 | Large title that collapses into the bar as content scrolls | `shell/LargeTitleScreen.tsx` + `collapse.ts` | adopt — large title lives in scroll content, the bar crossfades to it | existing (r351 N2) |
| 4 | Stack push on iOS with edge-swipe back; system back on Android | root `Stack` screenOptions (no global slide override) | adopt — platform-default animations, RTL-correct edge | existing (r326) |
| 5 | Sheets present over the screen and survive navigation | `ui/sheet.tsx` on the root `BottomSheetModalProvider` | adopt — one root provider, portal coordinates | existing (r341) |
| 6 | Sheets with detents (small / medium / large) | `SHEET_SNAPS` sm 0.4 · md 0.6 · lg 0.85 · full 0.96 | adopt | existing |
| 7 | A sheet that can be dismissed by drag, backdrop or the system back button | `enablePanDownToClose` + a labelled close seat | adopt | existing |
| 8 | Deep links that land on the exact record with a sane back stack | `ulara://` mirrors web paths; `scripts/capture/capture-deeplinks.sh` | adopt — path mirroring is the contract | existing |
| 9 | A "More" area that is grouped and searchable instead of an endless list | role-specific structure screens (institution, admin, owner consoles) | adapt — grouping by domain, plus global search (`app/search.tsx`) | existing |
| 10 | Tab press when already on the tab returns to the top | not implemented (no scroll-to-top seat) | proposal — needs a scroll registry per tab; recorded in PROPOSALS | — |

## B. First run, permission priming, sign-in (11–20)

| # | pattern | where in ULARA | decision | shipped |
|---|---|---|---|---|
| 11 | A first-run sequence of ≤4 screens with a visible progress and a skip | `app/onboarding.tsx` + `features/onboarding` | adopt | existing (r362) |
| 12 | Ask for a permission only after a one-line reason, in context | notifications + biometrics primed at the moment of use | adopt | existing (`lib/push.tsx`, `lib/biometric.tsx`) |
| 13 | Never show the OS permission dialog at launch | launch path routes through the priming copy | adopt | existing |
| 14 | An honest "no social login" stand-in: email + password, no dead buttons | `app/auth/index.tsx` | adopt — no disabled provider row pretending to work | existing |
| 15 | Password field with show/hide, correct keyboard type and autofill hints | `ui/fields.tsx` `SecretField` + `textContentType`/`autoComplete` | adopt | existing |
| 16 | Inline validation under the field, not a toast after submit | `Field error` + form validation (`ui/form.tsx`) | adopt | existing |
| 17 | A stable error taxonomy: wrong password / offline / locked / server | `src/lib/errors.ts` maps the API codes to Arabic | adopt | existing + docs(r396) |
| 18 | Returning users never see a login flash | session hydrate gate before the first route decision | adopt | existing (`app/index.tsx` gate) |
| 19 | Biometric unlock offered, not forced | `lib/biometric.tsx` optional unlock | adopt | existing |
| 20 | Institution selection as its own step when the account has many | `app/select-institution.tsx` | adopt | existing |

## C. Loading, empty, error, offline (21–32)

| # | pattern | where in ULARA | decision | shipped |
|---|---|---|---|---|
| 21 | Skeletons whose shape matches the final layout (row height, title+meta bars) | `ui/states.tsx` `Skeleton`/`SkeletonList` | adopt | `a11y(r396)` hides the bones from screen readers; shapes pinned |
| 22 | Skeleton → content with no layout shift | rows keep their height floors in both states | adopt (audited; the skeleton row is 64 = the row's seat) | existing |
| 23 | Empty states that teach the next action, with one real button | `EmptyState` with `room` art + action | adopt | existing (r334 B8), audited |
| 24 | Empty art drawn from the product's own language, not a cartoon | the four blueprint room sheets (`brand/plan`) | adapt — plan drawings, no mascot | existing |
| 25 | Errors speak like a person and offer exactly one recovery | `ErrorState` + retry, optional «أبلغ عن مشكلة» | adopt | `a11y(r396)` makes it announce |
| 26 | Offline is a state, not an error page | cached data + one honest offline line; `OfflineState` when the cache is empty | adopt | existing (r334 B8) |
| 27 | A global connectivity banner with one grammar everywhere | `OfflineBanner` + `NetworkBanner` | adopt | `a11y(r396)` live region |
| 28 | Writes are blocked honestly offline, reads stay | the resilience layer (`src/lib/resilience/**`) | adopt | existing |
| 29 | Partial data is labelled, never silently completed | `SimulatedBadge` «محاكاة» + «قيد التطوير» | adopt — honesty badges are product law | existing |
| 30 | Pull-to-refresh only where data is remote | `RefreshControl` on dashboards/feeds; absent on static pages | adopt | existing |
| 31 | A slow-server label after a few seconds instead of an endless spinner | `LoadingScreen`'s «الخادم يستيقظ…» after 6 s | adopt | existing (r327 B2) |
| 32 | Skeleton bones are decorative and never announced | — | adopt | `a11y(r396)` |

## D. Lists, gestures, touch (33–42)

| # | pattern | where in ULARA | decision | shipped |
|---|---|---|---|---|
| 33 | Virtualised lists with memoised rows and stable keys | `DataList` (FlashList v2 native, FlatList web) | adopt | existing; audited against `list-performance-*` |
| 34 | Swipe actions for the one frequent destructive row action | not implemented (destructive actions ride explicit confirm dialogs) | reject — the app's destructive flows are irreversible and need a confirm, not a swipe | — |
| 35 | Long-press for a context menu | not implemented | proposal — recorded with its interaction risk | — |
| 36 | Every drag has a tap alternative | no drag-only control exists (no reorder drag, no swipe-only action) | adopt (vacuously true, and now written as law) | `docs(r396)` |
| 37 | Press feedback is a small scale + opacity, on the UI thread | `motion/PressableScale` + the Button spring | adopt | existing |
| 38 | A pressed row changes ground, not geometry | `LedgerRow` / `Card` pressed ground | adopt | existing |
| 39 | Touch targets ≥44 dp; they grow with the reader's text size | `Button` (minHeight), `IconButton` (44²), rows (`scaledTouchFloor`) | adopt | `a11y(r396)` + the new `target-size` net |
| 40 | Icon-only controls carry a name | `IconButton label`, every screen | adopt | pinned by `a11y-labels.test.tsx` |
| 41 | Search with recent queries and filters, not a bare box | `app/search.tsx` global search + list-level search in the consoles | adapt — recents are not persisted yet; proposal | existing, partial |
| 42 | Row density stays one rhythm across the app | the ledger row vocabulary (48 dp seat, hairline separators) | adopt | existing |

## E. Motion and haptics (43–50)

| # | pattern | where in ULARA | decision | shipped |
|---|---|---|---|---|
| 43 | One duration + easing family for the whole app | `motion/presets.ts` (durations, `easings.ds`, three springs) | adopt | existing; documented in DESIGN-MOBILE §6 |
| 44 | Interaction uses springs; state changes use timings | press = spring snappy, entrances = timing ds | adopt | existing |
| 45 | Exits are faster than entrances | `durations.exit` 150 vs `entrance` 240 | adopt | existing |
| 46 | List entrance animates once, never on re-render | `useEntrance`/`useStaggerEntrance` gate + no layout-property animation | adopt | existing (r334) |
| 47 | Reduced motion collapses travel to an opacity/instant change, never removes feedback | every preset has a reduced branch (`useReduceMotion`) | adopt | existing; law restated |
| 48 | Nothing loops forever except a skeleton shimmer and an indeterminate ring | shimmer + busy ring are the only unlimited loops | adapt — both are honest busy signals, both freeze under reduced motion | existing |
| 49 | Haptic grammar: selection, impact tiers, success/warning/error — never on every press | `src/haptics.ts` (kill-switch, 60 ms floor, per-kind cooldown) | adopt | existing (r334) |
| 50 | Celebrations without mascots | mastery ring + count-up + one amber signal | adopt | existing |

## F. Colour, type, Arabic, themes (51–58)

| # | pattern | where in ULARA | decision | shipped |
|---|---|---|---|---|
| 51 | Light and dark are two designed themes, not an inverted filter | `ds.light` / `ds.dark` from the shared token JSON | adopt | existing |
| 52 | Contrast floors: 4.5:1 body, 3:1 UI, measured not asserted | `src/design/contrast.test.ts` | adopt | existing (r371); extended by law in DESIGN-MOBILE §2 |
| 53 | Colour is never the only signal | badges carry text; status rows carry the word | adopt | law restated |
| 54 | A type scale that survives 200% text size | `scaleLineHeight` + minHeight boxes | adopt | `mobile(r396)` fixes the last fixed-height control |
| 55 | Arabic rhythm: no tracking, line-height ≥1.35× (≥1.5 on body), no uppercase | `design/type.ts` + `<T>` | adopt | existing |
| 56 | Latin digits by default, an opt-in Arabic-Indic switch that flips live | `src/lib/format.ts` (`latn`/`num`/`pct`) + `useNumerals` | adopt — never `Intl` number formatting on Hermes | existing (r371 audit) |
| 57 | Mixed-direction runs: isolate LTR islands, never insert manual bidi marks | `rtlText` / `ltrText` helpers | adopt | existing |
| 58 | Elevation through a surface step + one soft shadow, never hairlines alone | `Card` (surface + hairline + the canon shadow tier) | adapt — this contradicts the old CONTRACTS "no shadows" line; the web canon wins and the contract was re-keyed | `docs(r396)` |

## G. Wide screens, tablets, foldables (59–62)

| # | pattern | where in ULARA | decision | shipped |
|---|---|---|---|---|
| 59 | A content column cap so lines stay readable on a tablet | 640 max content width in screens + tab row | adopt | existing (r383) |
| 60 | Side rail instead of a bottom bar on wide screens | not implemented (bottom bar capped and centred instead) | proposal — needs a width-class layout switch across 5 role tab sets | PROPOSALS |
| 61 | Two-pane master–detail on wide screens | not implemented (detail pushes on phones) | proposal — the lists and details exist; the split needs a router-level pane | PROPOSALS |
| 62 | Fold/unfold and split-screen keep state | rotation/width changes never remount screens; state lives in the query cache and per-screen hooks | adopt — no orientation lock (`orientation: "default"`) | existing config |

## H. Trust, safety, craft (63–64)

| # | pattern | where in ULARA | decision | shipped |
|---|---|---|---|---|
| 63 | Safety-critical timers survive background, kill and restore | the exam runner (timer + autosave + offline answer queue), untouched by any presentation change | adopt — behaviour frozen, only pixels move | existing tests (`exam-runner.test.tsx`) |
| 64 | The app never shows fake data as real | «محاكاة» / «قيد التطوير» badges wherever the product simulates | adopt | existing, audited route by route in LEDGER |
