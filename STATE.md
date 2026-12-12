# ULARA r420 — live state (≤30 lines, rewritten per phase)

Head: `d36d1429` on `main` (P1+P2+A-mobile-web pushed; Vercel prod follows each push)
Lead worktree: `ulara/` · A: `ulara-a` (r420/sub-a) · B: `ulara-b` (r420/sub-b)

## Shipped
- P1 `1b557257`: hero period/leading/cascade fixes; gsap+@gsap/react+paper-shaders+ogl installed; `lib/motion/stage.ts` (Lenis↔ScrollTrigger, matchMedia, token CustomEase); check-life stage waiver.
- P2 `852a0220`: poster hero — MeshGradient ground (+static RM poster), monumental headline w/ SplitText masked word rise (once/session), layered product window (tilt+drift), StageCursor. Verified 1440/390 screenshots; funnel tests 17/17.
- A (parallel): full-screen overlay menu `4895f00e`; kinetic headings + cinematic auth/error/app sheets `0c50fc78`; mobile-web sticky CTA + overflow sweep `d36d1429`. A round 2 (home heroes + view transitions) in flight.
- B (parallel): mobile CI summaries/preflight; living progress arc gradient (design-law exception test).

## Next 3 actions
1. P3 (lead): ink stage chapter + pinned role-morph chapter + horizontal gallery + progress hairline on the landing scroll story.
2. P5 sweep: phone-web screenshots (360/390/430) of public pages; fix overflow/touch issues found.
3. P8 loop: score weakest pages from screenshots (auth, app-download, home heroes), fix lowest first.

Red/blocked: none known. Pixel baselines stale by design (integrator regen later).
Owner-only: real-phone feel test, Apple/Google accounts, FCM/APNs.
