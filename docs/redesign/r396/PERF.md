# r396 — PERFORMANCE

Two columns only: **measured here** (a command in this sandbox produced it) and
**NOT measured here** (it needs a device/emulator or a macOS runner). Nothing
in this file is carried over from another round.

## 1. Bundle (the gate that can be measured anywhere)

Same instrument as `mobile.yml`'s *Bundle budget* step and
`apps/mobile/scripts/fast-lane.sh`: `npx expo export --platform <p>` into a
fresh directory, then the byte sum of `_expo/static/js/<platform>/*`.

| platform | before r396 (cut `5da70e2a`) | after r396 (head) | budget | headroom |
|---|---|---|---|---|
| android | **7.50 MB** | **7.50 MB** | 8.00 MB | 0.50 MB |
| ios | **7.50 MB** | **7.50 MB** | 8.00 MB | 0.50 MB |

The r396 changes are code, not assets: a new route (~4 KB source), two test
files (excluded from the production bundle), and a handful of wrapper props.
The measurement does not move at two decimal places — which is the honest
result, not a claim of a gain. The ceiling was **not** touched.

## 2. Test-suite cost (the other number a sandbox can measure)

| suite set | before | after |
|---|---|---|
| jest suites | 67 | **69** |
| jest tests | 2039 | **2189** |
| full run (2-CPU VM, `--ci --silent`) | ~33 s | ~33 s |

`target-size.test.tsx` adds 134 route cases and costs ~5.6 s on its own;
`pressables.test.tsx` adds 3 cases. The suite time stayed flat inside the
run-to-run spread.

## 3. What this round changed that should improve runtime feel (not claimed as measured)

- **Button is now a minHeight box.** At font scale 1.0 the resolved height is
  identical (content < 48), so there is no layout change; at large text sizes
  the pill grows instead of clipping. Zero cost at the default scale.
- **Rows use `scaledTouchFloor()`** — one `PixelRatio.getFontScale()` read per
  row render (cached by RN), identical value at scale 1.0.
- **Skeleton bones carry two extra props** — no render cost.
- **Live regions** are two props on three existing views.
- **The gallery route** is behind a module-scope constant; in a production
  export it renders a short notice, so it costs one screen's worth of imports
  (the primitives are already in the graph).

## 4. NOT measured here (and the exact instrument that would)

| metric | why not here | instrument |
|---|---|---|
| cold start → first interactive frame | no emulator/adb in this environment (`adb`, `emulator` absent) | `adb shell am start -W` + `dumpsys gfxinfo` on the Pixel-5-class AVD, release build |
| janky frames ≤5% / p99 frame ≤32 ms | same | `dumpsys gfxinfo <pkg> framestats` over 20 tab switches, 20 sheet open/close, a 200-row fling |
| tab-switch latency ≤100 ms to first paint | same | the same frame stats, per-switch |
| APK size per ABI | needs a native build | `android-apk.yml` artifact (`unzip -l` per ABI) |
| memory after a 10-minute soak | needs a device | `adb shell dumpsys meminfo` before/after `soak-run.sh` |
| iOS Instruments evidence | needs macOS | `build-ios-sidestore.yml` capture, or a local Instruments run |

The previous round's device numbers are **not** restated here as if they were
this head's: a number that was not measured on this commit is not evidence for
it.
