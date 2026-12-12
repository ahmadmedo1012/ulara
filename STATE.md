# ULARA r420 — live state (≤30 lines, rewritten per phase)

Head: `eaa62201` on `main` (lead P8 polish). Worktrees: lead `ulara/`, A `ulara-a`, B `ulara-b`.

## Shipped (all on main, Vercel READY per push)
- LEAD P1 `1b557257` hero bugfixes + GSAP stage (`lib/motion/stage.ts`, shaders/ogl installed, check-life waiver).
- LEAD P2 `852a0220` poster hero: MeshGradient ground, SplitText masked headline, product window (tilt/drift), StageCursor. Screenshots 1440/390 verified; funnel 17/17.
- LEAD P3 `ed9e44e6` progress hairline + ink stage chapter + pinned Pillars gallery (snap on phones).
- LEAD P3b `44a0e34c` ProductWindows pinned role-morph (5 screens by scroll, manual grab retires it) + kinetic section titles.
- LEAD P8 `eaa62201` institutions/principles identity polish.
- A: overlay menu, kinetic auth/error/app sheets, mobile-web sticky CTA + overflow sweep, home heroes draw themselves (`08752303`).
- B: SDK58 material deps (blur/glass/skia/linear-gradient), glass tab bar, living gradient arc, mobile CI summaries/preflight/smoke + foojay fixes.
- A round 3 (weakest public pages loop) in flight; B final verification in flight.

## Red / known
- Pixel baselines stale by design (integrator regen later, per r420 §0.3).
- View Transitions global: deliberately not shipped (A analysis: no navigate choke point; scoped VT already ships).

## Next (P8 loop)
Weakest surfaces by screenshots: none critical left on landing; auth/app pages being scored by A3. Then: upgrade pass (npm outdated/audit) in small steps.

Owner-only: real-phone feel test, Apple/Google accounts, FCM/APNs.
