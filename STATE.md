# r413 · wave log (rewritten each wave — ≤30 lines)

`main` = T6 landing-paint commit · working branch `world/r413`
Tags: `pre-wave0` `33087555` · `pre-wave1-r413` `2788d4ae` · `pre-t1-r413`
`b24765d8` · `pre-t6-r413` `86c76a69`

## Waves 0–2 (done, verified)
- r412 promoted. Hero mastery path: draggable 20-station card (44px, keyboard,
  RTL). T1 rhythm: one band cadence, ink gaps 126–150px at 1440 / 87–107px at
  390 (was 200–235); story named «قبل / بعد أُلارا»; phone story stacked, skin
  visible, words → before → after; sticky CTA absent at the top.

## Wave 3 — T6: the landing's first fold paints (verified on production)
- Cause: the eyebrow, lede and both doors began at opacity:0 until the reveal
  engine ran. The lede was the LCP element with 1.49s element-render delay.
- Fix: those four nodes no longer carry `data-w2-reveal`; the headline words
  and the art keep their motion.
- Production Lighthouse (mobile, simulate), `/` run 1 / run 2:
  perf **0.80 → 0.95 / 0.95**, LCP **4.3s → 1.0s / 0.8s**, TBT 250 → 220/240ms,
  CLS 0.004 → 0.005/0.001, a11y 1.0. All `/` targets met (≥0.92, ≤2.0s,
  ≤300ms, ≤0.05).
- Local built app: element render delay 1.49s → 0.245s, perf 0.97.
- `/auth`: perf 0.85, LCP 4.2s, CLS 0, a11y 1.0 — its form is a lazy route
  chunk; open (not in the exit scorecard, which asks a11y 1.0 there).

## Open
- T6 remainder: entry CSS 104.6 KB gz split by page family (landing critical
  ≤~40 KB), student-dashboard TBT ≤350ms (needs an authed Lighthouse session).
- Playwright e2e cannot start in this clone (two `playwright` copies).
- Next: T4 flagship screens (atlas first), then T3 motion, T2 art, T5 grammar.
