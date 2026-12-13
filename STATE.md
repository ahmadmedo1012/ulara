# ULARA r420 — live state (≤30 lines, rewritten per phase)

Head: `2125dccb` on `main`. Worktrees: lead `ulara/`, A `ulara-a` (`r420/sub-a`), B `ulara-b` (`r420/sub-b`).

## Shipped (all on main, Vercel READY per push)
- LEAD P1–P3b: GSAP stage (`lib/motion/stage.ts`), poster hero (MeshGradient, SplitText headline, product window), pinned chapters (ProductWindows morph, Pillars gallery, InkStage), StageProgress/Cursor.
- LEAD live-audit loop: hero pull loosened, footer/head/seam whispers, topbar mid-width burger handoff in owner sheet (`r369.css`), document-head air (word-spacing + contained underline + .4 orbit) on every `.p369-head`, auth eyebrow parens off + side art `.85/.3` (dark rule had targeted a dead class).
- A rounds 1–3: overlay menu, kinetic auth/error/app sheets, sticky mobile CTA, self-drawing home heroes, register widen + demo fade + legal air (salvaged `232ba84a`).
- B: SDK58 deps, glass tab bar, living gradient arc, mobile CI summaries/preflight/smoke + Maestro/foojay fixes (still pushing).

## In flight
- A4: logged-in shell audit (dashboards/course detail, hermetic fixtures `r420-shell.e2e.ts` probes in ulara-a).
- B1: mobile CI green-chase (workflows: mobile/android-apk/build-ios-sidestore).
- 2-agent cap: next delegations queue behind A4/B1 finishing.

## Red / known
- Pixel baselines stale by design (integrator regen later, r420 §0.3); Pixel check CI red expected.
- Reem Kufi display counters interlock at 600 — font-geometric; CSS letter-spacing forbidden (breaks joining). Word-spacing mitigation shipped; face swap is an owner/lead call.
- Wireframe/star-doodle head illustrations on campus/capabilities/help read as clip-art — A5 brief: replace with product/type compositions or remove.
- Preview port 4173 is A's worktree server; lead uses 4174.

## Next (P8 loop)
Finish live audit: landing footer/dark @390, /about, /competitions (auth-gated), Journey phone chips in motion. Then A5/B2 slices. Owner-only: real-phone feel test, Apple/Google accounts, FCM/APNs.
