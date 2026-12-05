# PLATFORM-POLISH — the A12 ledger (002-app-world-class, US7)

Every claim here carries its instrument. Nothing below is asserted
without a net, a rig leg, or a run.

## A12-01 — Material 3 touches

- **Navigation-bar alignment**: the tab bar is the shell's own
  `TabBar` (one seat, never-recompose contract — navigation-stability
  net), height aligned to the system nav-bar inset (`insets.bottom`
  consumed at the shell root).
- **Press feedback = state-layer law**: every pressable rides the ds
  press state (`pressFeedback`: scale ≈0.98 · opacity ≈0.9; bare rows
  fade 0.55–0.6) — `pressables.tsx` is the ONE seat; the design-law net
  fails raw opacity literals in screens.
- **Tonal surfaces audit**: surfaces ride `p.surface` / `p.surfaceHover`
  / `p.accentSoft` (the tonal family) — zero raw hex in app/ (the
  design-law net scans).

## A12-02 — Notification channels

Three kind channels + the default bell (`src/lib/push.tsx`):
`alerts-urgent` (HIGH) · `alerts-academic` (DEFAULT) · `alerts-general`
(DEFAULT) · `alerts` (HIGH, the default seat). The inbox's four kinds
(URGENT/ACADEMIC/SYSTEM/SOCIAL) map to these classes; the server-side
payload mapping is the backend's lane (untouched — recorded honestly in
`API-REQUESTS.md`). No `sound` key on any channel (the expo-notifications
"custom sound" honesty note, carried from the single-channel era). Net:
`platform-law.test.ts` pins the four registrations + importances + the
absent sound key.

## A12-03 — the ONE share door

`src/lib/share.ts` (`shareEntity`): the OS share sheet with the Arabic
subject (iOS `subject`, Android `dialogTitle`), the entity's `ulara://`
deep link, and the dismissal-is-not-an-error honesty rule. Wired on the
course detail (share action), library rows (long-press context menu),
social posts (long-press context menu); `results.tsx` keeps its legacy
direct seat (grandfathered, pinned by the net). Net:
`platform-law.test.ts`.

## A12-04 — back gesture

No custom back traps: `BackHandler` appears ONLY in `app/_layout.tsx`
(the shell's one honest seat). Predictive-back tolerance carried by the
stack navigator's native default (A6-04's work — the manifest declares
`androidPredictiveBackGestureEnabled`). Net: `platform-law.test.ts`
fails any screen-local BackHandler.

## A12-05 — foldables / tablets posture

The rig's tablet leg (pixel_tablet) + the size-density loop (320×568 /
360×640 × font 1.0/2.0) re-layout the LIVE app across viewport changes —
the session survives every `wm size` change (the flows anchor the
home-student seat after the override). Posture change = the same
re-layout contract; the MasterDetail panes (courses, calendar, messages)
read the width breakpoint live (A4-09/10 pairs). Instrument: the capture
run's tablet leg + size sheets.

## A12-06 — 48 dp

`target-size.test.tsx` is LAW (every pressable ≥ 48 dp; rows grow with
the glyphs — `scaledTouchFloor()`). The net runs on every PR; the
SwipeActions seats (A10-04) ride the same floor (`touchFloor + sp[12]`).

## A12-07 — iOS safe areas

`useSafeAreaInsets` is the ONE seat: the shell pads the status bar
(`paddingTop: insets.top` — LargeTitleScreen), the inbox pads its
header, the tab bar pads the nav bar. Mocked-insets proof:
`platform-law.test.ts` pins the consumption; zero raw
`StatusBar.currentHeight` reads anywhere (the net fails them).

## A12-08 — iOS context menus

Long-press context menus on the flagship surfaces (≤ 6): notifications
row (mark read — pre-existing), message thread (mark read — A10-04's
twin), library book row (share), social post (share). Every menu is an
ActionSheet (the same sheet grammar as everywhere else — detents +
grabber + spring), never a bespoke popover. The swipe actions' seats are
REAL buttons mounted behind the row (TalkBack reaches them without the
gesture).

## A12-09 — native-feeling sheets

A10-03's spring (`springs.sheet` — velocity carries into the dismiss) +
pan-down-to-close + the sm/md/lg/full detent preset + the grabber
(`handleIndicatorStyle`) — the sheet contract is pinned by
`sheet.test.tsx` + `motion-law.test.ts`. RTL: the sheet's content rides
the app-wide RTL layout; the destructive-separation law is RTL-mirrored
(cancel first in READING order). The iOS leg (simulator rig) is
dispatch-gated (`include_ios=true`) — the owner opts in when the minute
budget allows.

## A12-10 — large text

Font 2.0 legs ride every capture run (the combo legs + the size loop at
font 2.0). iOS Dynamic Type AX sizes: the `fontScale` reader
(`wrapLineLimit`) lets the correspondent name wrap instead of
ellipsizing (r383's identity law) — rows GROW with the glyphs
(`scaledTouchFloor`). Instrument: the run's font-2.0 sheets.

## A12-11 — OS-change tolerance

No pixel-perfect system-bar assumptions (the `StatusBar.currentHeight`
net); the reading column (`contentColumn`) keeps prose at a readable
measure from phones to tablets; insets drive every chrome pad. Newer OS
visual changes land INSIDE the insets the app already consumes.

## A12-12 — capture

The platform-polish set rides the capture run: Android legs
(pixel_5/pixel_6_pro/pixel_tablet) + the gated iOS simulator leg —
both platforms' sheets, the context menus' seats, and the swipe reveals
(`shots-motion.yaml`).
