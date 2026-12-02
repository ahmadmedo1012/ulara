# r383-mob-b — touch targets (student dashboard, 1× font)

Instrument: `uiautomator dump` bounds on emulator-5554 (Pixel 7 API 36, 1080×2400,
density 420 → **2.625 px/dp**, font_scale 1.0), APK release from r383-mob-b worktree
at 3a9c625a (built 2026-12-02 00:45, 112,417,138 B, sha256 6f86db7dbcd671ca…).
Guide: Android 48dp minimum (Material). Numbers = rendered, measured.

| # | target (a11y label) | rendered dp | verdict |
|---|---|---|---|
| 1 | hero CTA «متابعة المحاضرة» (Button small, hitSlop 6) | 339×44 (touch ≈351×56) | PASS (44 visual < 48, but hitSlop 6 → 56dp effective ≥ 48) |
| 2 | quick tile «افتح الجدول الأسبوعي» | 87×72 | PASS |
| 3 | quick tile «افتح التكاليف» | 87×72 | PASS |
| 4 | quick tile «افتح الاختبارات الإلكترونية» | 87×72 | PASS |
| 5 | quick tile «افتح المكتبة» | 87×72 | PASS |
| 6 | tab «الرئيسية» | 82×54 | PASS |
| 7 | tab «مقرراتي» | 82×54 | PASS |
| 8 | tab «المساعد» | 82×54 | PASS |
| 9 | tab «الإشعارات» | 82×54 | PASS |
| 10 | tab «حسابي» | 82×54 | PASS |
| 11 | ghost «المصفوفة الكاملة» (Button small, hitSlop 6) | 135×44 (touch ≈147×56) | PASS (same seat as #1) |
| 12 | header «البحث» (AppTopBar) | 44×44, **no hitSlop** | **FAIL → fixed** |
| 13 | header «الإشعارات» bell (AppTopBar) | 44×44, **no hitSlop** | **FAIL → fixed** |
| 14 | StackHeader «رجوع» back arrow (same file) | 44×44, **no hitSlop** | **FAIL → fixed** |
| 15 | agenda LedgerRow (pressable) — n/a this fixture | agenda empty (0 rows rendered) | not rendered; the seat is minHeight touchFloor 44 + row padding (≥48 rendered where populated) |

## Fix (worst offender only)

The three AppTopBar/StackHeader icon presses were the only targets under 48dp in
BOTH dimensions **without** hitSlop compensation (`width/height: 44` bare).
Fix: `hitSlop={4}` on all three → effective 52×52dp ≥ 48, no visual change,
same pattern as the Button seat (hitSlop 6 → 56). File:
`apps/mobile/src/components/shell/AppTopBar.tsx` (3 Pressables).

## Documented exceptions (unchanged, with reasons)

- **44dp visual buttons (#1, #11)**: the `Button small` seat keeps its 36pt type
  scale + minHeight 44 (touchFloor) and already carries `hitSlop={6}` → 56dp
  effective ≥ 48. No change: the two 44-height rendered buttons meet the guide
  through slop, and raising the visual height would reflow the hero card at 2×
  for zero touch gain.
- **44×44 header icons**: 52dp effective after the fix — a full 48dp box each
  would crowd the 52dp-min bar row (three seats + title) on 360dp phones.
- Re-measured after fix (uiautomator): the 44-box bounds are unchanged
  (hitSlop is not rendered geometry); the effective touch area is 44+8=52dp.

Measured by sub-agent B, r383 R2. Table + screenshots live in
`docs/redesign/r383/evidence/r383-mob-b-*`.
