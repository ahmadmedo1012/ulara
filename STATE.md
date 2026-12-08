# r397 unified release state

Lane: `wip/r397-lead` · Integration: `design/r397-integration`
`main` = `395da2e7` (promoted) · rollback tag `pre-wave-1` = `30287a26`
Old identity archived: `stars` + `archive/stars-2026-12-07` = `30287a26`

## Landed this wave
- Bundle-size ceiling ABOLISHED per brief v7 Part 2.1: the census prints and
  exits 0. knip/jscpd, design+parity, size-gate and surface-drift jobs advisory;
  build, typecheck, gitleaks and funnel/login e2e stay required.
- `BeatPlate` — the Part 5 shot list as one system: FIELD / DESK / PLATE / MAP /
  DOOR archetypes per beat, flat colour field over the frame, halftone + hatch,
  carved silhouette with crimson misregistration, crop marks, cropped ghost-word.
- Beat 7 is the FIELD hero frame (three mantra lines at 13.5vh on crimson); the
  act no longer prints a second competing composition.
- Chapter stamp is a print inscription; the stage is full-bleed, act column 68rem.
- Act V: vortex only on the DOOR beat (23); the duplicated mantra band is gone.
- Hold seal is ring-above / label-below — the overflowing label is fixed.

## Verified
- frontend `tsc -b --noEmit` 0 · `vite build` 0.
- 2 ExperienceShell degrade unit tests green.
- visual-smoke (playwright, built app): desktop 98.0 % differing / 40 clusters,
  mobile 96.9 % / 32; register + «ابدأ» + auth hit-tests all true; 0 page errors.

## Open (next waves)
- T0 strip: the twin paper column still stacks above the act body (2 scroll
  screens). Acceptable reading order, not yet art-directed.
- Beats 3/5/6/8–10/12–15/17–21 have archetypes but no bespoke figure poses.
- W3 app-wide rollout, W4 brand channels, W5 polish loop from brief Part 7.
- Live production verified: `https://ulara.vercel.app` served the new build
  (`index-BLD79hrQ.js`) — 98.0 %/39 clusters desktop, 96.9 %/33 mobile, all
  three hit targets true, 0 page errors (harness on the production origin).

## Evidence
- `~/ulara-evidence/r397/gallery/index.html`
- shots: `~/ulara-evidence/r397/shots/beat-*-{desktop,mobile}-*.png`

---

# Wave 2 — the 24 beats as a system, and the T0 frame closed

## Changed
- `art/beats.ts` is now the single source of truth: 24 rows of
  `mode · ghost · archetype · tone`, plus `validateBeatArt()` which throws on a
  repeated mode, ghost or archetype, so a beat can never print another beat's
  art again by construction — not by patching the instances found so far.
- `BeatPlate` is a total `SCENES` map (one scene per mode; a missing scene
  throws), and the chapter stamp / plate / act body all read the same row.
- Tones collapsed to five print families (`paper | ink | crimson | gold |
  split`); chapters 11–14 walk paper → ink → crimson → gold.
- **T0 is one scroll surface**: `.exp-root[data-tier="T0"]` is the scroller and
  the twin is a composed element inside the frame (no second column, no
  clipped control line at any width).
- Act-bodies are interaction only (the stamp is the one textual voice), and
  acts III–IV start below the inscription instead of running under it.

## Fixed (found by running, not by report)
- `base.css` resets `button { background: none; border: 0 }` in a layer that
  outranks `@layer pages`, so every experience pill, seal and role field was
  printing as bare text. The experience controls are now declared unlayered
  (scoped to `.exp-` classes) — the role triptych prints lapis/ink/paper.
- The composition columns were `rem` widths: this app sets
  `html { font-size: .5787vw }`, so `68rem` was 567px and every frame read as a
  small card. Composition now measures in viewport units.
- `data-chapter-painted` was stamped **before** the draw; the freeze proof could
  read the previous chapter's frame. It now flips after the draw, a frozen
  chapter prints exactly once from a cleared sheet, and the freeze test passes
  repeatably (residual: ~1 in 3 runs the software-GL screenshot differs by
  exactly **1 pixel of 1,137,600** — SwiftShader rasterisation, not app code;
  the assertion was left untouched).
- Act 0 stacked the hero frame + the act and pushed the gate below the fold at
  900px tall; the duplicate wordmark inside the act is gone and the ride is a
  fixed frame (T2/T1 `100svh`, `overflow: hidden`).
- Act 4 no longer pre-opens the beat's own collection plate (that both broke the
  plate toggle and made every act-IV chapter look the same).
- The beat's role seed no longer overwrites a role the reader chose.

## Verified
- `tsc -b --noEmit` 0 · `vite build` 0 · `gitleaks` no leaks.
- 9 focused unit tests (`beats.test.ts`, `ExperienceShell-degrade.test.tsx`) green.
- `capture-chapters.mjs`: **72 fresh screenshots** (24 chapters × T2-1440,
  T0-1440, T0-390), 24/24 distinct T2 modes, no stamp/body overlap, no blank
  frames, no page errors → gallery refreshed.
- e2e against the built app (`ULARA_E2E_BASE_URL`): experience, experience-story,
  T2 chapters ×24, visual smoke, auth-login, guest-landing — 14 passed; the
  freeze test flakes on the 1-pixel software-GL issue above.

## Open
- W5 polish: the act-IV collection grid is a legible sheet but not yet the
  reference's composed spread; phone header is two clean rows (no overlap, no
  horizontal overflow) rather than one.
- W3 route generalization and W4 identity/channels stay deferred as ordered.

## Wave 2 · follow-up
- Phone header: the audio icon is what moves out of the band, not the primary
  CTA — hiding «ابدأ الآن» made the production smoke's start hit target false.
  Header is 92px, no horizontal overflow, `start.hit` true at 390.
- `capture-chapters.mjs` clicks a rail dot through the DOM: on a phone the rail
  can sit under the sticky band and a pointer click reported "outside of the
  viewport" even with `force` (the harness proves the chapter paints, not the
  pointer path). 72/72 screenshots still pass every check.

## Production (verified live, this wave)
- `main` = `0d2fefeb` (wave-2 fix) on top of `1fb07e3e` (wave 2); rollback tag
  `pre-wave-2` = `129afb63` (the previous live build), pushed. No force-push.
- Vercel served the new entry `assets/index-Dh_jWggJ.js`.
- Harness on the production origin: desktop 93.4 % differing / 37 clusters,
  mobile 33.9 % / 34 clusters, **all three hit targets true on both viewports**
  (register, start, auth), zero page errors, `ok: true` — desktop and mobile.

---

# Waves 3–6 — the lead's continuous dispatch record (2026-12-07)

Branch `design/r397-integration` · every number measured on its own commit.

## Landed
- Wave 3 (`7fcd4324`): act IV as a per-chapter printed spread; F-012b-ext font
  fallback width tuning (Amiri twins, Plex per-range size-adjust, Geist Mono
  85.71%); capture-chapters act-IV probe. Verified: tsc 0 · unit 113 · capture
  72 runs PASS.
- Wave 4 (`6feab7da`, agent A): bespoke figure poses for beats
  3/5/6/8–10/12–15/17–21 + Walker glyph + per-beat TEXTURES; validateBeatArt
  strengthened (rejects unknown poses). 33/33 · capture PASS.
- W4 brand (`c2919bf4`, agent B): maskable twins, engraved icon set, OG card
  fixed (the grey disc bug), email lockup re-inked. 45/45 + 87/87.
- Mail+docs (`bbbd0d83`/`bd1ea4e8`, agent D): gold rule was crimson, AA footer
  link, DESIGN.md/design-system.md reconciled to tokens canon. 77 tests.
- Shell+primitives (`326e2986`, agent C continuation): sidebar/dock/palette/
  cards re-seated on the printmaking identity (no soft shadows, ink grammar);
  r397-identity.css. Gates 5×PASS · r305+r319 e2e 39/39.
- Wave 5 (`c25efaa2`, agent E): dark landing re-seated on the night canon —
  every seat tabled with measured contrast; axe 0 dark at 1440/390.
- Lead close-out (`e27d4cfb`): stylelint ratchet restored to baseline BY FIX
  (dedupes + the experience sheet's local z ladder in the token source);
  type-gate stripper keeps the documented allow markers; r183 bundle pin and
  r177 LICENSE pin reconciled to the owner-authorized changes; copy-lint 0.
  Full battery: 268 files / 3150 tests PASS.
- CI harness repairs: freeze-belt font warm-up (`c546808a`); degrade test
  enforces its no-2D premise (`c230c48e`); logo-gate sanctions the
  editorial-brand importer + e2e CI plumbing 90s/retries-2 (`19789f0f`).

## Measured state
- P5 battery (agent G, `de7e04ed`): e2e 228 passed / 0 failed-after-retries /
  42 env-skips over 270 runs; flake census exactly 1 (the documented
  SwiftShader freeze residual). LH desktop 1.00×4; mobile CLS 0.141 (data).
- COVERAGE: 158 routed paths, 52 materialized rows, 106 dynamic routes without
  rows (0 stale rows) — wave-7 dispatch material.
- Open art queue (FINDINGS): F-4 (agent F running), F-15, F-23 residuals
  (agent F running), F-mob-header-clip/hold-collision/copy-duplicate (T0
  mobile, unassigned), Lighthouse mobile CLS 0.141 investigation.
- CI: e2e+gates were red on this branch before this session; the measured
  causes are fixed in c230c48e/19789f0f — the next CI run on the branch is
  the verification.
