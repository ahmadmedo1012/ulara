# r413 · wave log (rewritten each wave — ≤30 lines)

`main` = T1 commit (this wave) · working branch `world/r413`
Rollback tags: `pre-wave0` = `33087555` · `pre-wave1-r413` = `2788d4ae` ·
`pre-t1-r413` = `b24765d8`

## Wave 0 — r412 promoted (verified)
- Fast-forward of `wip/r412-slop` (+ skip-link focus fix, APK meta refresh).
- tsc 0 · build 0 · landing overlap audit 0 · booked screenshots.

## Wave 1 — the hero's interactive mastery path
- `MasteryPath.tsx` replaces the static «مسار الإتقان» card: a native range
  (44px, keyboard, RTL) fills the ring, the count and the dot row; at 20 it
  reads «أتممت المسار». Demo label kept.

## Wave 2 — T1: landing rhythm + role narrative
- One band cadence: every sheet's seam is 64px of padding either side of the
  24px overlap (was 112 → measured ink gaps 200–235px, now 126–150px at 1440
  and 87–107px at 390). Head → body is one rung (--w-s5).
- The story band joins the page measure (it was the one full-bleed section).
- Role narrative: the stage names both poles — «قبل أُلارا» on the desk,
  a new «بعد أُلارا» chip that fades in on the same --p; the desk cap leaves
  as the after state arrives.
- Phone fixes found by looking: the pin stayed two-column at ≤960 (cascade
  order — the later sheet's unconditional grid beat the earlier media rule),
  so the copy ran off the edge; the stacked skin stayed hidden at rest
  (blank white card); phones now read words → before → after.
- Sticky phone CTA is absent at the top instead of sliding out of the fold
  (its exit overlapped the hero card — the audit's text-over-text).
- Verified: tsc 0 · build 0 · funnel unit 17/17 · stylelint/colour/raw-CSS/
  motion 0 findings · overlap audit clean 320–1920 both themes · no blank
  viewport at 390/1440 · screenshots viewed 1440 + 390, light + dark.

## Open
- Playwright e2e cannot start in this clone (two `playwright` copies) —
  pre-existing; the built-app smoke is a direct browser script.
- Next: T6 entry CSS + dashboard TBT, then T4 flagship screens (atlas first).
