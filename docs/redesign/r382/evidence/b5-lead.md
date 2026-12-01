# B5 lead (r382) — emulator proof, dark defect + fix

Instrument: `adb` only, emulator-5554 (Pixel_7_API_36), the signed
release APK `ulara.apk` from the `latest` release (112,411,722 B,
SHA-256 `546e3103…2d1fe` matches `SHA256SUMS.txt`). App installed and
launched; persisted demo session (`student@test.ly`) loaded — API
reachability proven by live data (dashboard greeting, attendance ring,
GPA, rank 1/31).

## Cells

| Cell | Result |
|---|---|
| Light home | clean — greeting, next-step card, stats band, quick actions, tab bar (`b5-light-home.webp`) |
| Dark settings (in-app «التفضيلات» → «المظهر» → «داكن») | renders fully in deep navy: theme segment, numerals, haptics, sections (`b5-dark-settings.webp`) |
| Dark home | **DEFECT**: stats band digits (2340 / 0 / 6) rendered RN-default black on the dark card — unreadable (`b5-dark-home-defect.webp`) |
| System-wide `cmd uimode night` | app stays in its persisted `ula-mobile-theme` pref (useColorScheme + store) — the in-app toggle is the supported path |

## Root cause + fix

`CountUp` rendered a bare RN `Text` with the caller's style and no
`color` → RN default black. Light mode hides it (white card + dark
ink agree); dark mode breaks (navy card + black ink).

Fix (`apps/mobile/src/motion/CountUp.tsx`): theme ink default —
`[{ color: p.text }, style]` with `p` from `usePalette()` (house token
#1E1A3C light / #F7F1E6 dark); an explicit `style.color` still wins.
`T`/`MetricHero` pattern (`color: p.text` at governance) already did
this per-seat; CountUp now does it for every seat at once (student
stats, teacher hero, results avg, governance heroes).

## Gates

- `npx tsc --noEmit` (apps/mobile) exit 0
- `npx jest src/motion/CountUp.test.tsx` 10/10 pass
- Post-fix visual proof needs a rebuilt bundle (NEXT: CI android-apk
  or owner) — the prebuilt APK predates the fix.
