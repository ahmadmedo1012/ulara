# ULARA r420 — live state (≤30 lines, rewritten per phase)

Head: `3376bba7` on `main`. Worktrees: lead `ulara/`, A `ulara-a` (`r420/sub-a`), B `ulara-b` (`r420/sub-b`).

## Shipped (all on main, Vercel READY per push)
- LEAD P1–P3b: GSAP stage (`lib/motion/stage.ts`), poster hero (MeshGradient, SplitText headline, product window), pinned chapters (ProductWindows morph, Pillars gallery, InkStage), StageProgress/Cursor.
- LEAD live-audit loop: hero leading, footer/head/seam whispers, topbar mid-width burger, document-head air, auth eyebrow/side-art, pin-fit (ProductWindows fits 1280×800 while pinned, 44svh body cap), pillars tick flush, principles poster column (monumental word + stack; compact mark on phones), footer halos feathered (blur 48, dark .05), institutions CTA capped 760px card.
- A rounds 1–5: overlay menu, kinetic auth/error/app sheets, sticky mobile CTA, self-drawing home heroes, register widen (`232ba84a`), phone crumb (`1bb39a2e`), admin numerals (`b17e7f9d`), wireframe plates retired (`bd7cb9d5`), `/app` 390 h1 colon (`00b9792c`). Shell-audit round in flight (app-shell.css + probes dirty in ulara-a).
- B: SDK58 deps, glass tab bar, living arc, hero-wash (`40eddaff`); `mobile-capture-r366` fresh dispatch `49046803440` in flight.

## In flight
- A5+: shell audit finish via `r420-shell.e2e.ts` probes (geometry defects hunt).
- B2: capture-rig verdict + tablet-leg fix if red; mobile-soak verdict; next visible mobile slice.
- LEAD: local Android emulator (Pixel_7_API_36 booted) — installing CI QA APK for real-app screenshots once download lands.

## Red / known
- Pixel baselines stale by design (integrator regen later); Pixel check CI red expected.
- Reem Kufi counters interlock at display sizes (font-geometric; word-spacing mitigation shipped).
- Preview ports: 4173 = A's server, 4174 = lead's.

## Next (P8 loop)
Lead: verify mobile app on emulator; re-audit A5 shell fixes live; landing 360px sweep. Owner-only: real-phone feel test, Apple/Google accounts, FCM/APNs.
