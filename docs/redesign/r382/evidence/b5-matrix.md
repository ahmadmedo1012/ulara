# B5 — mobile matrix (Pixel_7_API_36, `ly.ulara.app`, student home)

Instrument: `adb` + emulator-5554 only. App bundle: prebuilt release APK (JS not
rebuilt this round — code fixes apply to the next build; see note).

| Condition | Result | Evidence |
|-----------|--------|----------|
| Full phone (1080x2400 @420dpi) | clean — greeting, next-step card, stats band, quick actions, tab bar all render, no clipping | `b5-student-home-portrait.webp` |
| Small phone (480x960 @213dpi via `wm size`/`wm density`) | clean on re-run — same layout, no clipping. First cold boot hit an ANR under a box CPU burst; retry in calm box rendered immediately (transient, not a layout defect) | `b5-small-phone.webp` |
| 200% font (`font_scale 2.0`) | **defect found**: the ring percentage labels (`100%`, `31%`) overflowed the fixed-size `RingProgress` circles and were clipped by the ring stroke; KPI labels ellipsized | `b5-font200-before.webp` |
| Landscape forced | clean — no clipping | `b5-landscape.webp` |
| Tablet size | not run (single phone emulator; needs a tablet AVD) | NEXT |

## Fix (commit `fix(r382)` below; next build carries it)
`adjustsFontSizeToFit` + `numberOfLines={1}` on the ring labels in:
- `apps/mobile/app/student/(tabs)/dashboard.tsx` — attendance ring (64) + lecture-progress ring (44)
- `apps/mobile/src/features/governance/components.tsx` — `MetricHero` progress ring (64)

The centered `RingProgress` label now shrinks to fit its fixed circle at any
system font scale instead of overflowing. RN `Text` handles this natively;
`T` forwards `TextProps`, so the change is additive and inert at font_scale 1.

## Verification
- `npm run typecheck` exit 0; `npm run lint` exit 0.
- Mobile jest preset is broken in this worktree (jest-expo not installed relative
  to `apps/mobile` rootDir) — pre-existing, unrelated to this change.

## Caveat
The prebuilt APK predates the fix; the emulator shots above are the *before*
state for the 200% cell. Post-fix visual proof needs a rebuilt bundle (owner or
CI `android-apk` workflow). Code-level proof: `adjustsFontSizeToFit` is RN's
built-in shrink-to-fit — measured text behavior is deterministic of text width
vs the 44/64dp ring.
