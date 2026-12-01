# B5 post-fix verification (r382) — signed-look release bundle on emulator-5554

Bundle: locally built release APK (`assembleRelease`, code includes the
ring-label shrink `75bd56bb` + CountUp ink default `eba97d05`) —
112,410,230 B. Installed over the emulator; demo login
(`student@test.ly`) with institution pick.

## Cells (all post-fix)

| Cell | Verdict |
|---|---|
| Light 1x home | clean — rings 31%/100% fully inside; stats band readable (`postfix/light-1x.webp`) |
| Font 200% | rings CONTAINED + readable: 31% inside; 100% inside but the `0`s kiss the stroke (minor). Band/quick labels truncate (…intelligible). NOT tiny. (`postfix/font200.webp`) |
| Dark 1x home | **CountUp digits now cream + readable** (2340/0/6, fixed from black-on-navy); rings clean; no dark-on-dark anywhere (`postfix/dark-home.webp`) |
| Landscape | clean, no clipping (`postfix/landscape.webp`) |
| Tablet (2560×1600 @213dpi) | no clipping; content full-width stretched (hero text far right, ring far left — aesthetic density note, not a break); empty-agenda copy visible (`postfix/tablet.webp`) |
| Offline (wifi+data off) | cached data renders + «تعذر الاتصال بالشبكة» retry toast above the tab bar (brown toast, retry icon visible) (`postfix/tablet.webp` copy) |

## Honest leftovers (do not claim fixed)

- font200 ring 100% kissing the stroke; stats/quick labels truncated at 2x.
  Containment works; perfect fit at both extremes needs a layout pass
  (NEXT: multi-line labels or ring-label minimum sizes).
- Tablet content has no max-width: full-bleed stretch.
- Loading skeletons were not timed on a cold fetch; offline error +
  empty-agenda states are the captured evidence this round.
