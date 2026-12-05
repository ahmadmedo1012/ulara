# r396 — PROPOSALS (wanted, but not feasible inside this round's authority)

Each row says what it is, why it could not ship here, the effort and the risk.
None of these is a half-built button: nothing in the app pretends they exist.

| # | proposal | blocker | effort | risk |
|---|---|---|---|---|
| 1 | **Width-class side navigation rail** (≥840 dp) replacing the bottom bar | needs a router-level layout switch and a `useWindowDimensions` width class across five `ROLE_TABS` sets; must not remount tabs on rotate | M (2–3 days) | medium — tab state preservation is pinned by `navigation-stability.test.tsx`; a rail is a second shell |
| 2 | **Master–detail two-pane** for messages, courses, notifications, students | expo-router has no pane primitive; the detail screens push full-screen today. A pane needs a `+`-layout per section and a shared selection model | L (4–6 days) | medium–high — back-stack semantics on tablets must be designed, not guessed |
| 3 | **Long-press context menus** on list rows | changes the interaction model of every list; needs a device pass on Android's context-menu affordances and RTL anchoring | M | medium — a hidden action that users cannot discover is worse than a visible one |
| 4 | **Swipe actions** for frequent row actions | the app's destructive actions are irreversible and ride explicit confirms; a swipe would bypass the confirm | S | high — data-loss class |
| 5 | **Native `@expo/ui` sheets / pickers / switches** | native module → native fingerprint change + replaces the r341-stabilised sheet engine | L | high — the sheet engine is the most fragile native surface in the app |
| 6 | **Home-screen widgets** (next lecture, due assignments, mastery) | requires a native target (WidgetKit extension / Android AppWidget) → native project + store review; not achievable on the JS surface | L | high — needs a native engineer and a release |
| 7 | **Quick actions** (long-press the launcher icon → "الامتحانات", "الرسائل") | `expo-quick-actions`-class module → native fingerprint change | M | low–medium |
| 8 | **Persisted search recents** on `app/search.tsx` | needs a storage key decision + a privacy review (search terms can be sensitive); the query history currently dies with the screen | S | low |
| 9 | **Store asset generator** (feature graphic, phone/tablet screenshot sets, 6.9"/6.5"/12.9" iOS sets) | the assets must be captured from a **real running app**; this environment has no emulator, so any generated set would be fabricated pixels — exactly what the brief forbids | M | medium — the script must be re-runnable and capture-driven; blocked on device access, not on code |
| 10 | **Tab-press-to-top** (scroll to top on re-tapping the active tab) | needs a scroll registry per tab; `FlashList` and `ScrollView` scrollers both participate | M | low |
| 11 | **Pull-to-refresh haptic arming** at threshold | the grammar names it; wiring it needs a gesture-threshold hook on every refreshable screen | S | low |
| 12 | **Sheet focus-return assertion** in jest | RN's test renderer has no focus model; needs a device/VoiceOver pass to be honest | S | low |

## Why these are proposals and not TODOs in code

The brief's rule is that nothing fake ships: no disabled control, no placeholder
row, no "coming soon" tab. A proposal that names its blocker and its owner is
the honest seat for work that needs authority this branch does not have
(native fingerprint, device capture, or a second shell).
