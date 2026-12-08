# 013-mobile-life — Spec (Spec Kit lite)

**Constitution** = the life-round brief (§4.4 mobile mirror, §5 doctrine, §10 lane scope). Lane 4 owns `apps/mobile/**` UI + its workflows; behaviour tests stay green; never touch backend/api/Prisma/secure-store/auth behaviour.

## Problem
The app is mostly static: 147 routes, motion in ~36 files, springs in 3; toast/sheets/dialogs/fields/progress have no physics; institution group has zero motion. It reads primitive next to the rebuilt world.

## Goal
Every surface alive through ONE physical language (the contract springs), three tiers per surface (LIFE.md), budgets honoured, behaviour tests green.

## Functional requirements (verifiable)
- R1 `src/brand/life.ts` exists byte-for-byte (§4.4) and is exported through `src/brand/index.ts`.
- R2 Sheets present/dismiss with real spring physics; reduced-motion path intact.
- R3 Toasts arrive/leave with motion + press feedback; haptics on outcome via `onShow`.
- R4 Fields: focus bloom, error nudge, sliding Segmented slab, chip dip; no layout-property animation anywhere.
- R5 Cards/rows/chips share ONE press dip (`usePressDip`); ProgressBar draws with scaleX; RingProgress/CountUp unchanged behaviour.
- R6 Staggered entrances use the contract spring + capped 48ms stagger everywhere `useStaggerEntrance` is consumed.
- R7 Institution group (the 0/21 gap) gets section stagger + tactile rows.
- R8 Onboarding: parallax shape drift ≤ 2 ambient groups, desynchronised.
- R9 `tsc --noEmit` clean; jest green (2297+); `expo lint` 0 errors; no new heavy runtime.
- R10 Docs: LIFE.md per-surface three tiers; CENSUS before→after; DECISIONS/GATE-NOTES/REQUESTS/SKILLS-USED/MOTION-NOTES/FINAL.

## Non-goals
No per-row entrances on FlashList (recycling re-fires); no floating labels; no new deps (no Skia/Lottie/Rive/GSAP — no measured need); no EAS builds; no backend.
