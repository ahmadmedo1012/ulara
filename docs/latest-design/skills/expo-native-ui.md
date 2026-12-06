# expo-native-ui — applied

Scope: every Expo screen (`apps/mobile/app`, `src/components/ui`), styling + platform feel.
Method: the skill's styling/behaviour checklist walked against the real tree.

Findings
1. Legacy shadow keys on the one licensed surface (`Card`): the skill says use `boxShadow`,
   never `shadowColor/elevation`. BLOCKED-BY-LAW: `src/test/design-law.test.ts` pins
   `shadowColor` on `surfaces.tsx` AND fails on stale allow entries ("every allowlisted
   exception still earns its place"); editing mobile tests is outside this task's remit.
2. `borderCurve: "continuous"` absent from the 22 px card — FIXED (`surfaces.tsx`); inert on Android.
3. Safe area: skill prefers `contentInsetAdjustmentBehavior="automatic"`. Verified equivalent —
   `Screen` owns `useSafeAreaInsets()` top/bottom + `KeyboardAwareScrollView`; 0 raw
   `Dimensions.get` (grep), 1 `SafeAreaView` (the context package, allowed by the skill's own note).
4. Counters: `fontVariant: tabular-nums` absent (grep: 0). The data surfaces render figures via
   `MonoLabel` (Geist Mono, tabular by construction), so no drift — verified, no change.
5. `text selectable` on data: 2 seats use it; adding it to every grade/ID text is a touch-behaviour
   change on long lists (copy menu on long-press) — recorded as an owner decision, not forced.
6. Shadows: no `boxShadow` adoption possible for the card under finding 1; no other ad-hoc shadow
   (design-law scan green).
7. No `@expo/ui` `List` misuse to correct (the package is absent); virtualization uses FlashList (28 files).

Status: 1 blocked by law, 2 landed, 3–5 verified, 6–7 verified. tsc + design-law/semantic JEST green.
