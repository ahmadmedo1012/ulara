# r413 · wave log (rewritten each wave — ≤30 lines)

`main` = T4 atlas `9895be9c` + this log · working branch `world/r413`
Tags: `pre-wave0` `33087555` · `pre-wave1-r413` `2788d4ae` · `pre-t1-r413`
`b24765d8` · `pre-t6-r413` `86c76a69` · `pre-t4-r413` `ee25ece4`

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
- Production Lighthouse (mobile, simulate), `/`: perf **0.80 → 0.95**, LCP
  **4.3s → 0.8–1.0s**, TBT 220–240ms, CLS ≤0.005, a11y 1.0.

## Wave 4 — T4: the mastery atlas (matrix page), shipped and verified
- New band above the heat blocks: one 100% bar per course split by the five
  mastery levels, the concept total beside the name, a direct-label line
  naming only the levels that course has, and a row that jumps to its block.
  Data is the matrix payload the page already loads; the page's pending,
  error and empty states own the region. Tokens only; no colour-only read.
- Verified locally (1440/390/430, light+dark): 0 console errors; states forced
  by request interception — pending skeleton, error + retry, empty + courses
  door. Production (student@test.ly, real API) at 1440/390, light+dark:
  «هندسة البرمجيات: 8 مفاهيم — إتقان 2، جيد 2، يحتاج مراجعة 3، ضعف 1»، row
  click lands the course block at 140px (390) / 307px (1440), level filter
  dims 6 cells, **0 console errors, 0 failed requests**.
- Production `/` Lighthouse after deploy: perf **0.96**, LCP **0.88s**, TBT
  **206ms**, CLS **0.004**, a11y **1.0** — all budgets held.
- Also fixed: the r394 focus law the wave-1 path card broke (border-radius
  moved out of `:focus-visible`); the unit test caught it.

## Open
- T6 remainder: entry CSS 104.6 KB gz split by page family (landing critical
  ≤~40 KB), student-dashboard TBT ≤350ms (needs an authed Lighthouse session).
- T4 remainder: dashboard, lecture player, exam, teacher grading, admin/owner.
- Playwright e2e cannot start in this clone (two `playwright` copies).
