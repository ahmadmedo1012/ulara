# BENCHMARK-2 — World-class mobile reference study (ULARA)

**Scope.** Reference study for the ULARA mobile app — an Arabic-first (RTL) educational platform with roles *student, teacher, institution, owner, admin*, built on React Native + Expo (expo-router, Hermes). Identity: warm paper background, indigo ink, amber accent; Baloo Bhaijaan 2 (display) + Readex Pro (body); 22 px radii; pill buttons; academic tone; no game vocabulary; mascot only in empty/error states; all numerals through one formatter (e.g. «٧٨٫٤٪»).

**Method.** Every external claim links to a source page fetched and read for this study. Unverifiable claims are marked **(inference)**; unknowns needing a repo audit are marked **TO-FILL-FROM-CENSUS** (filled below where the census answered them).

---

## 1. Cold start & splash

**What the best apps do.** The platform launch frame is indistinguishable from the app's first frame: same background, logo already placed, no white flash, no layout jump when React mounts. Splash is not marketing space, and it hides only after fonts and shell are ready.

**Published patterns.** Android 12+'s [SplashScreen API](https://developer.android.com/develop/ui/views/launch/splash-screen) fixes icon geometry: with an icon background the icon must be **240×240 dp** within a **160 dp** circle; without, **288×288 dp** within a **192 dp** circle. Android distinguishes cold/warm/hot starts, says "always optimize based on an assumption of a cold start", and defines **TTID** (first frame) and **TTFD** ("when the app is actually usable") — [launch-time guidance](https://developer.android.com/topic/performance/vitals/launch-time). Apple's [Launching page](https://developer.apple.com/design/human-interface-guidelines/launching) says the launch screen "isn't part of an onboarding experience or a splash screen, and it isn't an opportunity for artistic expression" and should be "nearly identical to the first screen". [expo-splash-screen](https://docs.expo.dev/versions/latest/sdk/splash-screen/) offers `preventAutoHideAsync()`; [expo-font](https://docs.expo.dev/versions/latest/sdk/font/) provides `useFonts`/`loadAsync` plus a config plugin so fonts precede first paint.

**Adapt for ULARA.** Splash background = paper token; indigo mark centered (RTL-neutral, so no mirroring jump); hide only after both fonts resolve and the shell measures once. Budget TTFD ≤ 2,500 ms on a mid-tier reference device **(inference)**.

**Acceptance criteria.** AC-1: startup telemetry emits `ttid`/`ttfd` (unit test). AC-2: with fonts mocked, splash hide runs only after both font promises resolve (sequencing test). AC-3: splash background token equals shell paper token in light and dark (snapshot). AC-4: TTFD p50 ≤ 2,500 ms over 20 cold starts (e2e gate). AC-5: no unformatted numeral at first paint.

## 2. Onboarding

**What the best apps do.** Top onboarding is short, value-framed, reversible: core screen within a minute, skippable, and skipped content never returns. Depth appears progressively.

**Published patterns.** Apple's [Onboarding guidance](https://developer.apple.com/design/human-interface-guidelines/onboarding) targets a "quick start", warns against flows that "require people to memorize a lot of information", and mandates skipping: if people "skip the tutorial when they first launch your app… don't present it again on subsequent launches, but make sure it's easy for people to skip it". NN/g defines [Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/) as deferring "advanced or rarely used features to a secondary screen". A ≤ 4-panel cap is our rule **(inference)**.

**Adapt for ULARA.** Four screens: value framing; role selection (five roles); the one genuinely needed permission (notifications, deferrable); first-step pointer into role home. Arabic-first RTL copy, academic register, no gamified vocabulary. Skip is a plain pill, always visible; state persists per role; mascot excluded (empty/error only).

**Acceptance criteria.** AC-1: onboarding config declares ≤ 4 panels (schema test). AC-2: skip reachable in one tap from any panel and persists (store test). AC-3: after skip, never re-presented on relaunch. AC-4: progress indicator exposes step count/labels for assistive tech. AC-5: role choice drives home routing (router redirect test).

## 3. Auth & data-entry forms

**What the best apps do.** Login is invisible to password managers and keyboards: correct autofill hints, OTP filled from SMS, validation timed so it can't mislead, return key walking the form in order.

**Published patterns.** [RN TextInput `autoComplete`](https://reactnative.dev/docs/textinput) documents `username`, `new-password`, `one-time-code`, `sms-otp`; iOS [textContentType](https://developer.apple.com/documentation/uikit/uitextcontenttype) is the UIKit equivalent, including [.oneTimeCode](https://developer.apple.com/documentation/uikit/uitextcontenttype/onetimecode). Google's [SMS Retriever](https://developers.google.com/identity/sms-retriever/verify) requires the message be **≤ 140 bytes**, contain the code, and include an **11-character hash** identifying the app. Apple's [Text fields guidance](https://developer.apple.com/design/human-interface-guidelines/text-fields): "validate fields when it makes sense" — validate "when people switch to another field", while account-name/password checks "need to happen before people" move on. [KeyboardAvoidingView](https://reactnative.dev/docs/keyboardavoidingview) adjusts "height, position, or bottom padding based on the keyboard height".

**Adapt for ULARA.** Every credential field carries `autoComplete`; OTP field carries `sms-otp` (Android) / `one-time-code` (iOS); backend SMS template conforms to the 140-byte/hash contract. Format validation on blur, availability errors on submit; error copy from the central Arabic strings file, RTL, no Latin mixing. Return key chains phone → OTP → profile. Padding keyboard mode on iOS, `adjustResize` on Android **(inference)**.

**Acceptance criteria.** AC-1: schema test asserts every auth field declares a published `autoComplete` value. AC-2: OTP input maps per-platform hints. AC-3: 0 errors while typing, 1 after blur (fireEvent test). AC-4: error strings render with `dir=rtl` from the central module. AC-5: return-key chain order asserted. AC-6: backend OTP message meets the ≤140-byte + 11-char-hash contract (mock payload test).

## 4. Home "continue/next-step" hero

**What the best apps do.** Learning apps lead with one dominant "resume" object — item, unit, percent complete — plus a short next-steps row. The hero paints cache-first and refines when fresh data lands, with skeletons shaped exactly like the content.

**Published patterns.** The structure synthesizes cited fundamentals: [Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/) (show the next small step) and [Skeleton Screens 101](https://www.nngroup.com/articles/skeleton-screens/) — a skeleton is "a placeholder for a loading page" that "reduces the perceived loading time". Specific hierarchy choices **(inference)**.

**Adapt for ULARA.** Hero = last-touched lesson/exam-prep item: course name (Readex Pro), unit title (Baloo Bhaijaan 2), completion via the single formatter («٧٨٫٤٪»), one amber pill CTA ("Continue"). Below: ≤ 3 secondary cards (next session, due work, announcement). Teacher variant mirrors with next class and pending reviews. Skeleton equals hero geometry; zero height shift. Mascot banned here.

**Acceptance criteria.** AC-1: hero renders from persisted cache before network resolves. AC-2: exactly one primary CTA (element-count test). AC-3: `formatPercent(0.784)` → «٧٨٫٤٪» (formatter unit test). AC-4: skeleton vs content height diff = 0 px (snapshot). AC-5: resume deep-link lands on the exact lesson route.

## 5. Lists & data display

**What the best apps do.** Recycle rows instead of remounting, paginate by cursor, and bridge image loads with tiny placeholders so content appears without layout jump.

**Published patterns.** Shopify's [FlashList](https://shopify.github.io/flash-list/) ([README](https://github.com/Shopify/flash-list)) documents v2 as "rebuilt from the ground up for RN's new architecture", JS-only, that "doesn't require any estimates"; "No more blank cells" via view recycling; "Efficient memory usage: recycles views instead of destroying them"; multiple recycling pools via `getItemType`; new-architecture only. [expo-image](https://docs.expo.dev/versions/latest/sdk/image/) documents `placeholder` (including [ThumbHash](https://evanw.github.io/thumbhash/) strings), `recyclingKey`, and `transition`. Cursor-vs-offset is a backend contract detail **(inference)**.

**Adapt for ULARA.** Course/announcement/People lists run FlashList v2 with `getItemType` pools (header/text/image rows), stable keys from cursor item IDs (never indices), expo-image with ThumbHash placeholders generated at upload, `transition` ≤ 150 ms **(inference)**. Skeleton rows match final heights; the swap must not shift scroll position. **Census answer:** the house pattern is `DataList` (FlashList v2 native / FlatList web fallback) + `usePagedList` cursor walk — consolidation + nets, not a rewrite.

**Acceptance criteria.** AC-1: key function deterministic from item ID (reshuffle test). AC-2: cursor append yields no duplicates across three mocked pages (nets test). AC-3: mixed rows declare `getItemType` (pool separation test). AC-4: every remote image shows a ThumbHash placeholder with network blocked (snapshot). AC-5: skeleton→content swap shifts scroll ≤ 1 px.

## 6. Tab bars & navigation

**What the best apps do.** Top-level navigation is shallow, role-aware, preserved across launches, and grows into a sidebar/two-pane layout on tablets rather than stretching a phone bar.

**Published patterns.** Apple's [Tab bars guidance](https://developer.apple.com/design/human-interface-guidelines/tab-bars): a tab bar "lets people navigate between top-level sections"; "use a tab bar to support navigation, not to provide actions"; consider one "that adapts to a sidebar as an alternative for an app with a complex information structure"; keep tab items enabled "even when their content is unavailable". Material 3's [Navigation bar](https://m3.material.io/components/navigation-bar/overview) lets people "switch between UI views on smaller devices"; M3 groups large-screen patterns under [canonical layouts](https://m3.material.io/foundations/adaptive-design/canonical-layouts/overview). Android [predictive back](https://developer.android.com/guide/navigation/predictive-back-gesture) is governed by the `android:enableOnBackInvokedCallback` manifest flag. UI state across process death: Android's [Save UI states](https://developer.android.com/topic/libraries/architecture/saving-states). RTL flips automatically per Apple's [Right-to-left guidance](https://developer.apple.com/design/human-interface-guidelines/right-to-left). A "≤ 5 destinations" cap is **(inference)**.

**Adapt for ULARA.** Phone: role-scoped tab bar mirrored for RTL — first tab starts at the reading edge. Tablet: side rail + detail pane for teacher/institution consoles. Predictive back opted in; tab scroll position and stack restored after process death. Tabs never perform actions (no "log out" tab). **Census answer:** `roleTabs.ts` is the single tab source; `RoleSideRail` ships for ≥ 840 dp in all five role layouts; Messages master-detail is live.

**Acceptance criteria.** AC-1: per-role tab config matrix yields 2–5 tabs for all five roles. AC-2: tabs are navigation-only (no action handlers; contract test). AC-3: config asserts `enableOnBackInvokedCallback=true`. AC-4: simulated process death restores selected tab + stack. AC-5: in RTL, first tab renders at the reading-start edge.

## 7. Sheets & dialogs

**What the best apps do.** Sheets carry focused modal work with a visible dismissal path; destructive choices are distinct, separated, confirmed — and their order mirrors in RTL.

**Published patterns.** Apple's [Sheets guidance](https://developer.apple.com/design/human-interface-guidelines/sheets) distinguishes **modal** sheets from nonmodal ones and defines the button trio — **Close** "dismisses a sheet without saving any changes"; **Cancel**/confirm "dismisses a sheet after completing a task or explicitly saving changes". Detents are a UIKit primitive: [`UISheetPresentationController.detents`](https://developer.apple.com/documentation/uikit/uisheetpresentationcontroller/detents), iOS 15+. For irreversible actions, [Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts) says to "display an alert" when someone initiates "a destructive action that they can't undo". M3 documents [Bottom sheets](https://m3.material.io/components/bottom-sheets/overview). System controls mirror automatically in RTL per Apple's [RTL guidance](https://developer.apple.com/design/human-interface-guidelines/right-to-left).

**Adapt for ULARA.** All modals are bottom sheets: 22 px top radii, paper surface; medium detent for pickers, large for forms. Destructive buttons use plain red text — never amber — separated from confirm by a hairline; the pair's order flips with locale so the destructive action never sits where the confirm thumb expects it.

**Acceptance criteria.** AC-1: every destructive action routes through a confirmation sheet. AC-2: destructive and confirm are non-adjacent (≥ 1 separator element). AC-3: visual order mirrors when locale is RTL (per-locale snapshot). AC-4: sheets use the 22 px radius token. AC-5: scrim tap dismisses non-submitting sheets.

## 8. Empty / error / offline states

**What the best apps do.** Loading, empty, error, and offline are four distinct designed states with distinct actions: skeletons while loading, illustrated encouragement when truly empty, actionable error copy, and a persistent offline affordance with automatic recovery.

**Published patterns.** [Skeleton Screens 101](https://www.nngroup.com/articles/skeleton-screens/) frames skeletons as the loading placeholder that "reduces the perceived loading time". Offline detection: [NetInfo](https://github.com/react-native-netinfo/react-native-netinfo) exposes `useNetInfo()`/`isConnected`. [Playing haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics) — "avoid overusing haptics" — informs state feedback. Retry/backoff specifics and illustration rules are **(inference)**.

**Adapt for ULARA.** Empty = mascot illustration + one academic line + one pill action ("Browse courses"); error = never the mascot, a neutral system glyph plus the error code from central strings; offline = slim amber banner under the header ("Try again" pill), NetInfo-driven, auto-dismissed on reconnect. Retry is idempotent, re-issuing only the failed request. No sound in error states **(inference)**. **Census answer:** `EmptyState`/`ErrorState`/`OfflineState`/`OfflineBanner`/`Skeleton` all exist as the house kit — task is coverage + distinction per surface.

**Acceptance criteria.** AC-1: every list surface implements the four-state contract (contract test). AC-2: offline banner appears when `isConnected` is false, disappears on reconnect. AC-3: "Try again" re-issues exactly one request for the failed page. AC-4: mascot referenced only by empty-state screens (repo grep gate). AC-5: error copy renders localized text + code, never a raw exception.

## 9. Haptics

**What the best apps do.** Strong platforms ship haptics through one central vocabulary — selection ticks for choices, impact for physical events, notification patterns for outcomes — and abstain where it distracts.

**Published patterns.** Apple's [Playing haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics): **Notification** haptics give "feedback about the outcome of a" task; "avoid overusing haptics"; don't repurpose patterns. Android primitives: [`VibrationEffect.createOneShot/createPredefined/createWaveform`](https://developer.android.com/reference/android/os/VibrationEffect) and [`HapticFeedbackConstants`](https://developer.android.com/reference/android/view/HapticFeedbackConstants). [expo-haptics](https://docs.expo.dev/versions/latest/sdk/haptics/) wraps iOS `ImpactFeedbackGenerator` / `NotificationFeedbackGenerator` / `SelectionFeedbackGenerator`. Exam suppression and reduce-motion gating are our rules **(inference)**.

**Adapt for ULARA.** One haptics module with an allowlist (the existing `src/haptics.ts` door: kill-switch, 60 ms floor, per-kind cooldown): selection tick on tab/picker change, light impact on pull-to-refresh trigger, notification success/warning/error for submission outcomes. Hard-disabled during exams and long-form Arabic answer typing. Default ON with stored opt-out (owner-approved, on main).

**Acceptance criteria.** AC-1: module rejects events outside the allowlist. AC-2: exam route flag makes all haptic calls no-ops. AC-3: tab change maps to selection feedback only. AC-4: outcomes map success→notification-success, error→notification-error. AC-5: with reduce-motion set, module emits nothing.

## 10. Dark mode & contrast

**What the best apps do.** Dark mode is a re-toned palette (not inversion); text keeps AA contrast in both themes; type scales to the user's setting up to 200% without clipping; apps draw edge-to-edge under system bars.

**Published patterns.** [WCAG 2.2 Contrast Minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) requires **4.5:1** for normal text and **3:1** for large text; non-text UI needs 3:1 (1.4.11). Android documents [dark theme](https://developer.android.com/develop/ui/views/theming/darktheme) first-class; Android 14's [behavior changes](https://developer.android.com/about/versions/14/summary) introduced **non-linear font scaling up to 200%**, advising UI testing to ensure apps "can accommodate larger font sizes". Apple's [Typography guidance](https://developer.apple.com/design/human-interface-guidelines/typography) stresses Dynamic Type and "larger accessibility type sizes". For apps targeting **SDK 35+** on Android 15+, [edge-to-edge is enforced](https://developer.android.com/develop/ui/views/layout/edge-to-edge). An Arabic line-height floor ≈1.5 at large accessibility sizes is our rule **(inference)** (house floor 1.35 at 100%).

**Adapt for ULARA.** Dark palette: deep indigo-ink surfaces, paper-warm elevated tones, amber re-tuned to ≥ 3:1 on dark surfaces; body text ≥ 4.5:1. Test at `fontScale` 2.0 with the Baloo Bhaijaan 2 line-height floor so diacritics never clip. Edge-to-edge with safe-area insets consumed everywhere (Android 15+). **Census answer:** `contrast.test.ts` computes WCAG luminance from generated tokens; one pinned gold-on-cream 4.41 near-miss is the only exception.

**Acceptance criteria.** AC-1: build-time gate computes ≥ 4.5:1 text and ≥ 3:1 large/non-text over all token pairs. AC-2: no raw hex outside the token file. AC-3: at `fontScale=2.0`, no text node overflows on five core screens. AC-4: every screen consumes safe-area insets. AC-5: Arabic body line-height ≥ 1.5 when scale > 1.3.

## 11. RTL & Arabic typography

**What the best apps do.** First-class Arabic apps mirror layout via logical properties, isolate embedded Latin/numerals with bidi controls, keep one numeral policy, and choose fonts whose Arabic and Latin share metrics.

**Published patterns.** Apple's [Right-to-left guidance](https://developer.apple.com/design/human-interface-guidelines/right-to-left): system elements "flip automatically in the RTL context", with Western vs Eastern Arabic numeral treatments shown as first-class options. [UAX #9](https://www.unicode.org/reports/tr9/) defines **explicit directional isolates — LRI, RLI, FSI, PDI** — the correct way to embed Latin snippets inside Arabic without scrambling surrounding text. Both brand fonts carry Arabic subsets: Baloo Bhaijaan 2 and Readex Pro list `arabic` + `latin` in [google/fonts metadata](https://github.com/google/fonts) (specimens: [Baloo Bhaijaan 2](https://fonts.google.com/specimen/Baloo+Bhaijaan+2), [Readex Pro](https://fonts.google.com/specimen/Readex+Pro)). Numerals: `Intl.NumberFormat('ar-EG')` resolves `numberingSystem: 'arab'`; `format(78.4)` → «٧٨٫٤»; percent style defaults to **0 fraction digits** and appends an invisible U+061C mark — so the formatter must set `maximumFractionDigits` explicitly and strip U+061C to yield exactly «٧٨٫٤٪» (verified locally; API per [MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)). Truncation rules (ellipsis at reading-end, never mid-word) **(inference)**.

**Adapt for ULARA.** One formatter module (`formatNumber/formatPercent/formatDate`) is the only legal path to rendered numerals; policy = Arabic-Indic digits, Western digits preserved for IDs/codes wrapped in FSI/PDI isolates. Leading/trailing only; no absolute left/right. Line-height floors per §10. **Census answer:** `BidiText`/`isolateLatinRuns` and the `format.ts` law exist — the work is net coverage and bypass hunting.

**Acceptance criteria.** AC-1: `formatPercent(0.784, 1)` returns exactly «٧٨٫٤٪» with no U+061C (char-code assertion). AC-2: `formatNumber(78.4)` returns «٧٨٫٤». AC-3: lint/grep gate fails any numeral/date interpolation bypassing the formatter. AC-4: bidi-wrap utility surrounds Latin tokens with FSI/PDI codepoints. AC-5: truncated Arabic strings end with one ellipsis at the reading-end edge.

## 12. Performance & reliability

**What the best apps do.** Lean JS engine, lazy secondary surfaces, no long synchronous work on the JS thread, publish to current OS SDKs, and privacy metadata declared before store review.

**Published patterns.** [Hermes](https://reactnative.dev/docs/hermes) is "an open-source JavaScript engine optimized for React Native" giving "improved start-up time, decreased memory usage, and smaller app size"; default since RN 0.70 ([release post](https://reactnative.dev/blog/2022/09/05/version-070)). Android Vitals' [ANR definition](https://developer.android.com/topic/performance/vitals/anr): "input dispatching timed out… within 5 seconds". Play's [target-API policy](https://support.google.com/googleplay/android-developer/answer/11926878): from **August 31, 2026**, "new apps and app updates must target Android 16 (API level 36) or higher". Apple's [Upcoming requirements](https://developer.apple.com/news/upcoming-requirements/) lists 2026 "SDK minimum requirements" entries referencing **Xcode 26 or later using an SDK for iOS 26**. Apple's [Privacy manifest files](https://developer.apple.com/documentation/bundleresources/privacy_manifest_files) declare "what data a third-party SDK collects and the required reasons APIs it uses". [Expo Router](https://docs.expo.dev/router/introduction/) provides file-based routing; lazy-loading secondary consoles and bundle trimming are our rules **(inference)**.

**Adapt for ULARA.** Hermes on (verified in QA artifact); expo-router with lazy routes for institution/owner/admin consoles; no synchronous work > 100 ms on the JS thread **(inference)**; TTID/TTFD + per-screen frame-time metrics recorded in the rig; target API 36 ahead of the 2026 deadline; iOS ships a complete privacy manifest and purpose strings for notifications/camera.

**Acceptance criteria.** AC-1: config asserts Hermes enabled and `targetSdkVersion` ≥ 36. AC-2: iOS target includes `PrivacyInfo.xcprivacy` and purpose strings for every requested permission. AC-3: lint fails on synchronous loops/storage reads inside scroll containers. AC-4: router config asserts a lazy boundary per secondary console. AC-5: frame-time telemetry emits per-screen p95 frame duration.

---

## (a) Top patterns to adopt

| Pattern | Source | Measurable target |
| --- | --- | --- |
| Splash = first frame; hide after fonts | [Android SplashScreen](https://developer.android.com/develop/ui/views/launch/splash-screen) · [HIG Launching](https://developer.apple.com/design/human-interface-guidelines/launching) · [expo-splash-screen](https://docs.expo.dev/versions/latest/sdk/splash-screen/) | 0 px flash diff; AC-1.2/3 |
| TTID/TTFD cold-start instrumentation | [Android launch-time](https://developer.android.com/topic/performance/vitals/launch-time) | TTFD p50 ≤ 2,500 ms (inference budget) |
| Skippable, non-repeating, ≤ 4-panel onboarding | [HIG Onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding) · [NN/g Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/) | skip in 1 tap; never re-shown |
| Autofill + OTP hints on every auth field | [RN TextInput](https://reactnative.dev/docs/textinput) · [SMS Retriever](https://developers.google.com/identity/sms-retriever/verify) | 100% fields hinted; SMS ≤ 140 B + 11-char hash |
| Validate on field switch | [HIG Text fields](https://developer.apple.com/design/human-interface-guidelines/text-fields) | 0 keystroke-time errors; errors post-blur |
| FlashList v2 recycling + type pools | [FlashList README](https://github.com/Shopify/flash-list) | no blank cells; stable ID keys |
| ThumbHash image placeholders | [ThumbHash](https://evanw.github.io/thumbhash/) · [expo-image](https://docs.expo.dev/versions/latest/sdk/image/) | placeholder on 100% remote images |
| ≤ 5 role-gated tabs; tablet sidebar; state restore | [HIG Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars) · [Android Save UI states](https://developer.android.com/topic/libraries/architecture/saving-states) | 2–5 tabs/role; restore after process death |
| Predictive back opt-in | [Android predictive back](https://developer.android.com/guide/navigation/predictive-back-gesture) | `enableOnBackInvokedCallback=true` |
| Modal sheets with detents; destructive separated & mirrored | [HIG Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) · [detents](https://developer.apple.com/documentation/uikit/uisheetpresentationcontroller/detents) · [HIG Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts) | confirm-before-destructive; RTL mirror test |
| Four-state surfaces + NetInfo offline banner | [NN/g Skeleton Screens](https://www.nngroup.com/articles/skeleton-screens/) · [NetInfo](https://github.com/react-native-netinfo/react-native-netinfo) | all lists implement contract; retry = 1 call |
| Haptics allowlist; none during exams | [HIG Playing haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics) · [VibrationEffect](https://developer.android.com/reference/android/os/VibrationEffect) | allowlist-enforced; exam mode silent |
| AA contrast + 200% scaling + edge-to-edge | [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Android 14](https://developer.android.com/about/versions/14/summary) · [edge-to-edge](https://developer.android.com/develop/ui/views/layout/edge-to-edge) | 4.5:1 / 3:1 gates; no clipping at 2.0 |
| Single ar-EG formatter + bidi isolates | [UAX #9](https://www.unicode.org/reports/tr9/) · [MDN Intl](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat) | «٧٨٫٤٪» exact; lint blocks bypass |
| Hermes + API 36 + iOS 26 SDK + privacy manifest | [Hermes](https://reactnative.dev/docs/hermes) · [Play policy](https://support.google.com/googleplay/android-developer/answer/11926878) · [Apple upcoming reqs](https://developer.apple.com/news/upcoming-requirements/) · [Privacy manifests](https://developer.apple.com/documentation/bundleresources/privacy_manifest_files) | targetSdk 36; manifest present |

## (b) Sources

**Android:** [1] SplashScreen API · [2] App launch-time · [3] ANRs · [4] Predictive back · [5] Edge-to-edge · [6] Android 14 changes · [7] Dark theme · [8] Save UI states · [9] HapticFeedbackConstants · [10] VibrationEffect · [11] SMS Retriever · [12] Play target API — full URLs inline above.

**Apple:** [13] HIG Launching · [14] HIG Onboarding · [15] HIG Text fields · [16] HIG Tab bars · [17] HIG Sheets · [18] HIG Alerts · [19] HIG Playing haptics · [20] HIG Typography · [21] HIG Right-to-left · [22] UITextContentType · [23] .oneTimeCode · [24] Sheet detents · [25] Privacy manifests · [26] Upcoming requirements — full URLs inline above.

**React Native / Expo / libraries:** [27] RN TextInput · [28] KeyboardAvoidingView · [29] Hermes · [30] RN 0.70 post · [31] RN 0.86 post · [32] expo-splash-screen · [33] expo-font · [34] expo-image · [35] expo-haptics · [36] Expo Router · [37] FlashList · [38] ThumbHash · [39] NetInfo — full URLs inline above.

**Standards / research / fonts:** [40] WCAG 2.2 Contrast Minimum · [41] NN/g Progressive Disclosure · [42] NN/g Skeleton Screens 101 · [43] Unicode UAX #9 · [44] MDN Intl.NumberFormat · [45] M3 Navigation bar / Bottom sheets / Canonical layouts · [46] Baloo Bhaijaan 2 / Readex Pro specimens — full URLs inline above.

**Locally verified (not web):** Node `Intl` — `ar-EG` resolves `numberingSystem: 'arab'`; `format(78.4)` → «٧٨٫٤»; percent style defaults to 0 fraction digits and emits a trailing U+061C mark.

## (c) Gap vs ULARA today — filled from the 2026-12-06 census

| Item | Census answer |
| --- | --- |
| Cold-start TTID/TTFD | Instrument exists (`capture-device.sh` → `cold-start-<device>.txt`); baseline numbers recorded in `PHASES.md` A0 when run artifacts land. |
| Navigation structure | `roleTabs.ts` single source, 2–5 tabs/role; `RoleSideRail` ≥ 840 dp all roles; Messages master-detail live; predictive back/state-restoration → tasks A6-04/09. |
| Lists | FlashList 2.3.3 in 32 files / 6 FlatList residuals; `DataList` + `usePagedList` cursor walk; key/pool/placeholder tasks A5. |
| Font loading | `src/design/fonts.ts` + type scale; config-plugin preload + no-FOUT net → tasks A2-05/A8-01. |
| Auth forms | autofill/textContentType audit → tasks A3-01..06 net; OTP SMS contract documented A3-07. |
| Haptics | single door `src/haptics.ts` (kill-switch, 60 ms floor, cooldowns), default ON w/ opt-out; exam silence net → A10-06. |
| Dark contrast | `contrast.test.ts` (WCAG from tokens); only pinned exception: gold-on-cream 4.41. |
| Bundle/SDK/privacy | JS ≤ 8 MB gate live; R8/Hermes verification → A1-10; API 36 → A1-11; privacy manifest audit → A1-12. |
