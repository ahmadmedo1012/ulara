# r396 — «التطبيق العالمي» · PLAN

**Branch:** `design/r396-mobile-app`
**Cut from:** `origin/main` @ `5da70e2a` (`chore(r391): green the size gate and record the branch dispositions`), 2026-12-05.
**Scope:** the whole Expo app — `apps/mobile/**` — on one branch, one PR.
**Owner seat:** the mobile app (section 4 of the brief). No backend, no web, no
workflow file is touched from here.

## 1. Why this round exists

The r371 round closed the identity drift, the Intl leak, the contrast audit and
the label net. What it did **not** have was a measurement of the touch floor
across the whole route tree, and its own log records the other ceiling plainly:
*«device verification (real Android/iOS scroll physics, FlashList recycling,
keyboard behavior) is pending — no emulator/device in this sandbox»*.

r396 therefore does two things and refuses a third:

1. **Adds instruments that are honest in this environment** (jest route walks,
   bundle export, token/contract checks) and fixes what they find.
2. **Rewrites the mobile's written law** so the next engineer inherits the
   measured truth instead of the stale paragraph.
3. **Does not claim** native frames, jank percentages, cold-start milliseconds
   or VoiceOver passes it could not run. Those are in `FINAL.md` under
   NOT-done with the exact command that would measure them.

## 2. Baseline (measured on the cut, before any r396 change)

| instrument | command | value |
|---|---|---|
| typecheck | `npx tsc --noEmit` | PASS (exit 0) |
| jest | `npx jest --ci` | **67 suites · 2039 tests · PASS** |
| tokens | `npm run tokens:check` | PASS (icons + dark splash byte-identical) |
| contract | `npm run contract-check` | PASS — no drift, 253 routes |
| bundle android | `npx expo export --platform android` | **7.50 MB** of the 8.00 MB budget |
| routes | `find app -name '*.tsx'` | 146 files = 13 layouts + 133 routes |

The iOS export was run in the same gate ladder (see `PERF.md` §1); the number is
recorded there because both platforms must be measured together.

## 3. The work order (and what was actually done)

| item | brief | state in this round |
|---|---|---|
| R1 | skills research + install | **done** — 6 skills installed with licence records, proof-of-use rows in `SKILLS.md` |
| R2 | world-class app survey, ≥60 patterns | **done** — `PATTERNS.md`, 64 rows, no app names |
| R3 | mobile design law + primitives + gallery | **done** — `apps/mobile/docs/DESIGN-MOBILE.md`, the touch-box/state/skeleton fixes, `app/dev-gallery.tsx` |
| R4–R7 | first launch, shell, every screen, tablets | **audited + partially rebuilt** — the four route nets cover all 134 routes; the direct changes are listed in `LEDGER.md`; device-only claims are NOT-done |
| R8 | accessibility + international craft | **done where measurable** — `target-size` net added (0 offenders), live regions added, label net already green; VoiceOver passes NOT-done |
| R9 | motion + haptics | **audited** — the grammar already exists (`src/motion`, `src/haptics`); no new loop, no new duration; recorded in DESIGN-MOBILE.md §6–7 |
| R10 | offline, notifications, widgets | **audited** — existing resilience layer documented; widget/shortcut ideas in `PROPOSALS.md` |
| R11 | performance + size | **measured where possible** — bundle before/after in `PERF.md`; device numbers NOT-done |
| R12 | store assets | **NOT done** — no captures available without a device; `PROPOSALS.md` records what the script must do and why it is blocked |
| R13 | tests + evidence | **done for jest**; emulator/contact-sheet evidence NOT-done (no `adb`) |
| R14 | docs + lock-in | **done** — this directory + `DESIGN-MOBILE.md` + CHANGELOG |

## 4. The one-line rule this round kept

Section 5 of the brief: *never fake green*. The round's own log therefore
separates **measured** (numbers a command produced here) from **proven by
inspection** (a test walks the tree) from **not measured** (device). Every
section below carries that label.
