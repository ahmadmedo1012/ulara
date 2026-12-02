# r387 — HANDOFF (lanes, status, cross-lane requests)

Round: «الانسجام» — smooth, unified, uncropped, overlap-free on EVERY screen.
Three new instruments (scroll-perf, clip-audit, harmony-audit) + the eyes-first
loop. Brief: owner's r387 order (2026-12-02 14:30 Libya). Start head: `8af53fe4`
(r383 closed, R383-FINAL landed; matrix 28 green + 3 policy-skips).

## Push protocol (binding)

- **Lead (Instinct remote agent) is the SOLE PUSHER to `main`.** Lane workers
  deliver unified-diff patches (or precise file-level reports) to the lead via
  the main agent; lead reviews, runs the targeted gates (tsc -b via
  `npm --prefix frontend run typecheck`, affected vitest, `vite build`,
  jscpd=242, zero-trace), commits with the lane prefix, pushes FF.
- No worker pushes, no force-push, no history rewrite. the retired-identity branch, the
  five tags, releases: never touched. No EAS. `apps/mobile/**`, `backend/**`,
  `.github/workflows/**`: out of every lane's edit scope — route needs below.
- Generated files (`*.generated.ts`, `design-tokens.build.*`, lockfiles) are
  REGENERATED, never hand-merged.

## Lanes

- **P — Scroll performance** (worker agent-01M8VBV54HZYXJP1BSY12WR63F):
  `docs/redesign/r387/scroll-perf.mjs` per brief §3.1 (CDP scroll traces,
  phone profiles, 4×/6× throttle, budget p95 ≤ 24 ms / ≤ 2 frames > 50 ms per
  1000 px), cause traces, fixes in `frontend/src/lib/motion/**`, ScrollSpine,
  bands, cursor, reveals, preloader, page transitions. A/B numbers per fix.
- **C — Clip & background continuity** (worker
  agent-01M8VBV5RQBSJG6B5Q2E89T5KT): `docs/redesign/r387/clip-audit.mjs` per
  §3.2 (10 widths × 2 themes × 2 fixture sets), ranked findings + fixes in
  `frontend/src/components/landing/**` visual structure + art components
  (coordinate with lead before touching shared styles).
- **H — Harmony** (worker agent-01M8VBV6AH74NK79R2D9A5TF8R):
  `docs/redesign/r387/harmony-audit.mjs` + `COHERENCE.md` per §3.3 (computed
  style census, colour/type/shape/spacing/motion/icon limits), token-collapse
  PROPOSALS (radius 7→5, shadow 6→3, font-size 10→9, control heights
  36/44/48, icon boxes 16/20/24/32) — lead applies token/primitive edits;
  H migrates pages via patches riding the eyes-first loop.
- **Lead (me):** integration + sole push; `shared/design.css`, tokens,
  primitives (only editor until announced here); V1 public site, V2 student,
  V3 teacher/admin/quality/owner/institution (18 DENSITY_CROWDING cells
  first), V4 shell + cross-browser; reviewer pass (~hourly contact-sheet
  reads with the §4 rubric); lock-in items (§7.6).

## Status (rolling)

- [x] r383 closed on main (`8af53fe4`); remote = main + the retired-identity branch only.
- [x] Lanes claimed; workers P/C/H started by main (2026-12-02 14:32).
- [ ] Instruments 3.1/3.2/3.3 built and first full runs (background).
- [ ] Eyes-first loop V1–V4 (two consecutive empty passes per route).
- [ ] Token-set collapse (H proposes, lead applies, pages migrate).
- [ ] Reference craft rounds #1 #2 (notes in /tmp only — never its name here).
- [ ] Lock-in: pixel baselines one late commit; sweep wiring via request
  below; `/__design` + `DESIGN.md`; bundle ceiling honest; production at HEAD.

## Cross-lane requests

- **`.github/workflows/**` (wire the three instruments into the product
  sweep):** requested here; the remote/owner side integrates the workflow
  change. Do not edit workflows from any lane.
- **`apps/mobile/**`, `backend/**`:** out of scope this round.

## Rules binding all lanes

`main` only; small commits, one cause/class each; never fake green (no
`overflow:hidden`/`display:none`/clip to hide an overlap, no disabling an
effect without replacing its function, never loosen a detector/threshold, no
`letter-spacing` on Arabic, never shrink text to fit). Identity stays (warm
paper / indigo ink / amber signal, Baloo Bhaijaan 2 + Readex Pro, 22px radii,
pill buttons, duotone icons, academic tone). Tests are law. The private craft
reference is measured with the eyes only and its name/domain is NEVER written
in this repo (zero-trace enforces).
