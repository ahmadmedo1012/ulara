# ULARA r420 — live state (≤30 lines, rewritten per phase)

Head: `c02c67fd` on `main`. Worktrees: lead `ulara/`, A `ulara-a` (`r420/sub-a`), B `ulara-b` (`r420/sub-b`).

## Shipped (all on main, Vercel READY per push)
- LEAD P1–P3b: GSAP stage, poster hero, pinned chapters, StageProgress/Cursor.
- LEAD live-audit loop: hero leading, whispers, topbar burger, document-head air, auth eyebrow/side-art, pin-fit (44svh cap), pillars tick, principles poster column, footer halo feather, institutions CTA card.
- LEAD perf: landing lazy chunk (`71e4c014`) — index JS gz 101.8→32.7KB; GSAP landing-only. Deep-links/funnel/routing tests green.
- LEAD fixes: 404 plate hugs art (`85a34438`); StageCursor mounts (`96c9c204`, ref-before-active deadlock).
- A rounds 1–6: overlay menu, kinetic sheets, sticky CTA, home heroes, register widen, crumb, admin numerals, wireframe retire, /app colon, shell audit, error-sheet seats (`5e9eb51c`), StickyCta twin-retire (`c02c67fd` — lead-verified live on /maintenance 390).
- B: SDK58 deps, glass tab bar, living arc, hero-wash (`40eddaff`); Android/iOS/Mobile lanes SUCCESS at 40eddaff; capture ceiling fix `7ad686ec`, capture rerun in flight.

## In flight
- A6: retired-heads live verification (PublicPages dirty), auth 390 first-screen.
- B2: capture rerun verdict (75m ceiling), mobile-soak verdict, then void/wireframe mobile slice (lead emulator findings queued: welcome void + wireframe art, login void + blue links; star-in-mark = owner call).

## Verified this round
Real app on emulator (Pixel_7_API_36): CI QA APKs 3fcc8a0f + 40eddaff (hero-wash warm ✓) screenshotted. RM final states. Widths 360–1440 clean. Live site + local in browser. Console sweep clean.

## Red / known
- Pixel baselines stale by design (integrator regen later); Pixel check CI red expected.
- Reem Kufi counters interlock at display sizes (font-geometric; mitigations shipped).
- Logo mark carries a star — brand asset, owner call.

## Next (P8 loop)
Lead: verify A6 heads/auth slices live; delegate B3 when B2 reports. Owner-only: real-phone feel test, Apple/Google accounts, FCM/APNs.
