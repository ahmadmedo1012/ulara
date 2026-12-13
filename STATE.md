# ULARA r420 — live state (≤30 lines, rewritten per phase)

Head: `96c9c204` on `main`. Worktrees: lead `ulara/`, A `ulara-a` (`r420/sub-a`), B `ulara-b` (`r420/sub-b`).

## Shipped (all on main, Vercel READY per push)
- LEAD P1–P3b: GSAP stage, poster hero, pinned chapters (ProductWindows morph, Pillars gallery, InkStage), StageProgress/Cursor.
- LEAD live-audit loop: hero leading, whispers (seam/head/footer halos), topbar mid-width burger, document-head air, auth eyebrow/side-art, pin-fit (44svh body cap), pillars tick flush, principles poster column, footer halos feathered, institutions CTA card.
- LEAD perf: landing lazy chunk (`71e4c014`) — index JS 335KB/101.8KB gz → 132.9KB/32.7KB gz; GSAP now landing-only. Deep-links + funnel 17/17 verified.
- LEAD fixes: 404 arch plate hugs art (`85a34438`, viewBox crop + 164/116 CLS reserve); StageCursor mounts (`96c9c204` — ref-before-active deadlock since P2; hot/label states probe-verified).
- A rounds 1–5: overlay menu, kinetic sheets, sticky CTA, home heroes, register widen, phone crumb, admin numerals, wireframe retire, /app colon, shell audit (`bc405b04`).
- B: SDK58 deps, glass tab bar, living arc, hero-wash (`40eddaff`, Mobile lane SUCCESS).

## In flight
- A6 (delegated): error-sheet family seats (500/403/maintenance/offline), retired-heads live verification, auth 390 first-screen.
- B2: capture-rig run `49046803440` CANCELLED — B editing `mobile-capture-r366.yml`; Android QA run `49047600031` (40eddaff) still in progress. Lead relayed emulator findings to B (welcome/login voids, wireframe hero art, off-palette links, star in logo mark = owner call).

## Verified this round
Real app on local emulator (Pixel_7_API_36, CI QA APK 3fcc8a0f): welcome + login screens captured. RM landing paints final states. Widths 360/1024/1100/1280/1440 clean (no overflow, pins fit). Live site checked in browser (dark hero).

## Red / known
- Pixel baselines stale by design (integrator regen later); Pixel check CI red expected.
- Reem Kufi counters interlock at display sizes (font-geometric; mitigations shipped).
- Logo mark carries a star — brand asset, owner call (no-stars ruling).

## Next (P8 loop)
Lead: install hero-wash APK when lane lands + verify wash/voids; re-audit A6 slices live. Owner-only: real-phone feel test, Apple/Google accounts, FCM/APNs.
