# expo-ui — applied

Scope: sheets, toggles, pickers, grouped rows (`apps/mobile/src/components/ui`, `app/`).
Method: the skill's component-choice table run over every control seat.

Findings
1. The skill's first mandate — use `@expo/ui` `BottomSheet`/`Switch`/`Picker` — needs the package
   installed. BLOCKED-BY-LAW: the task freezes lockfiles ("do NOT regenerate … lockfiles") and the
   app is a prebuilt native project (`apps/mobile/android` committed), so a new native module means a
   rebuild + CI matrix change, outside "mobile UI only".
2. Sheet stack is owned in-repo (`src/components/ui/sheet.tsx` + `sheetConductor`): one presenter,
   drag phases, reduce-motion gate. The skill's ownership rule (one sheet primitive, no per-screen
   forks) is satisfied — grep: no second `@gorhom/bottom-sheet` import site outside the primitive.
3. Toggle: one RN `Switch` seat (`app/settings.tsx`, biometric/notifications) — the skill's fallback
   rule allows RN built-ins only when `@expo/ui` is unavailable; here it is un-installed, so it is
   the documented fallback path, not an oversight.
4. Virtualization: `@expo/ui` `List` is NOT virtualized; the app never reaches for it (absent) and
   uses FlashList for feeds (28 files) — satisfied.
5. `Host` wrapper rule: N/A (package absent); recorded so a future migration starts at `Host`.

Status: 2–4 verified, 1 deferred with the exact freeze rule cited; no code change (proof above).
