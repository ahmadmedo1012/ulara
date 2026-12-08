# Implementation Plan — Spec 004 (Lane 4, Mobile World Rebuild)

## P0 — Foundations
- [x] Branch `world/4-mobile-app` from `origin/main`, pushed. (SHA e01aef2d)
- [x] `apps/mobile/src/brand/world.ts` — the contract mirror (SHA d27a8a05)
- [x] Theme/token re-key through one choke point (`design/tokens.ts`), typed
      surface unchanged for all 147 routes. (SHA d27a8a05)
- [x] Spec Kit artifacts + `.git/info/exclude` (`.specify/`, agent folders).

## P1 — Tactile control system
- [x] Button press recipe (drop + inset edge + ring, 2dp travel, world spring
      release, 90ms press-in). (SHA d27a8a05)
- [x] Card → radius lg (22) + world shadow-1; inputs radius md (16);
      sheets/panels 32. (SHA d27a8a05)

## P2 — First frame + brand
- [x] Splash grounds + notification tint re-key; dark splash mark regenerated
      with the amber star. (SHA d27a8a05)
- [ ] Root icon-generator grounds (PAPER/INK constants in
      `scripts/brand/build-app-icons.mjs`) — owned by lane 1 → REQUESTS.md.

## P3 — Tests re-pinned to the world law
- [x] contrast AA re-pinned on the world palette (both themes). (SHA d27a8a05)
- [x] design-law allowlist licenses the world sources (world.ts, tokens.ts).
- [x] web-parity split: generated baseline (still green) + forward
      world-contract mirror check (skips until lanes 1–3 land the CSS).
- [x] Old-look pins rewritten (presets, semantic, type, text, RingProgress,
      boot, Logo, onboarding-a11y). 88 suites / 2293 tests green.

## P4 — Capture census + evidence
- [ ] `docs/world/lane4/CENSUS.md` — screen groups ranked by gap.
- [ ] QA APK dispatched on the branch (android-apk.yml, lane=qa).
- [ ] Capture matrix quick run (pixel_5 + pixel_tablet, seeded backend).
- [ ] Fresh-eyes review round 1 (≥9/10 per surface group) from capture sheets.
- [ ] Fix round + review round 2.

## P5 — Pipeline excellence (branch-local)
- [ ] Verify `mobile-capture-r366` quick matrix green end-to-end on the branch.
- [ ] Verify `build-ios-sidestore` unsigned IPA builds on the branch.
- [ ] Record build minutes, APK/IPA sizes, JS bundle size in FINAL.md.

## P6 — Convergence
- [ ] `docs/world/lane4/GATE-NOTES.md` — every moved gate + why.
- [ ] `docs/world/lane4/REQUESTS.md` — cross-lane needs.
- [ ] `docs/world/lane4/REFERENCE-NOTES.md` — measured references → tokens.
- [ ] `docs/world/lane4/BENCHMARK-2.md` — extends B1-BENCHMARK with fresh study.
- [ ] `docs/world/lane4/FINAL.md` — WORLD-LANE4-FINAL marker, per-surface
      before/after, scores, measurements, empty NOT-done list.
- [ ] PR world/4-mobile-app → main (ready, not draft), then STOP.

## Risks & mitigations
- **Pre-existing main redness** (icons:check drift + schema drift on main
  since Dec 7) — documented in GATE-NOTES; identical regen SHAs prove it is
  not caused by this lane.
- **Type bump 14→16 could reflow tight screens** — mitigated by the app's
  existing fontScale 1→2 survival tests + the capture matrix (font 2.0 legs).
- **The generated sheet still holds r397 crimson** — intentional: it is the
  web-parity baseline, not the runtime palette; lane 1 re-keys the shared JSON
  at integration.
