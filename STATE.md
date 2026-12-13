# ULARA r420 — live state (≤30 lines, rewritten per phase)

Head: `d3cb2dc0` on `main`. Worktrees: lead `ulara/`, A `ulara-a` (`r420/sub-a`), B `ulara-b` (`r420/sub-b`).

## Shipped (all on main, Vercel READY per push)
- LEAD P1–P3b: GSAP stage, poster hero, pinned chapters, StageProgress/Cursor.
- LEAD live-audit loop: hero leading, whispers, topbar burger, document-head air, pin-fit (44svh), principles poster, footer feather, institutions card.
- LEAD perf/fixes/gates: landing lazy chunk (`71e4c014`, entry 32.7KB gz); 404 plate; StageCursor deadlock; print→EOF; motion gate + kh DEBT; color/raw-css clean; suite 3440/3440.
- A R6 (7) + R7 (3) + R8 (2): lazy-CSS audit×3, hero-ring numeral (`1b9d9c11`), print contract (`4fac577d`); tablet/RM/keyboard/error-dark/public-full measured CLEAN; Kufi crowding non-overlap, no churn.
- B: SDK58, glass tab bar, arc, hero-wash (`40eddaff`); capture f2.0 rig fix (`62dce249`); smoke logout fix (`ef8ff47e`, Mobile journey SUCCESS); B3 welcome wireframe retired (`b67d370a`) + login void killed/links amber-ink (`d3cb2dc0`) — BOTH emulator-verified.

## In flight
- A9 (dispatched): deeper authed pages, forgot/reset flows, offline boundary, 320px sweep, guest boot fallback.
- B3: register void (~38% dead above bottom CTA, measured /tmp/emu-reg.png) → capture re-dispatch once → soak once (sequenced).

## Verified this round
Emulator @d3cb2dc0: welcome plate centred (/tmp/emu-b3.png), login flows under fields + amber links (/tmp/emu-login3.png), register cards clean w/ void nit. Mobile lane SUCCESS; Android QA SUCCESS @d3cb2dc0. A8 slices verified. Production 200; six gates green.

## Red / known
- Pixel baselines stale by design (integrator regen later).
- Reem Kufi counters interlock at display sizes (font-geometric; measured non-overlapping).
- Logo mark carries a star — brand asset, owner call.

## Next (P8 loop)
Lead: verify A9 slices + B register void on emulator; B capture/soak verdicts. Owner-only: real-phone feel test, Apple/Google accounts, FCM/APNs.
