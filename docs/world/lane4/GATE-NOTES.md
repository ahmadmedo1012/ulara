# Lane 4 — gate notes (every gate/baseline this branch moves, and why)

The integrator re-pins these after the four-lane merge. Lane 4 never edited
the shared gate files themselves — only its OWN test/doc files inside
`apps/mobile/**` and, where noted, additions to allowlists in lane-owned
tests.

## Gates this branch MOVES (all inside apps/mobile, lane-owned)

| Gate / test | What changed | Why |
|---|---|---|
| `apps/mobile/src/design/contrast.test.ts` | now measures the WORLD palette | the runtime palette re-keyed to the world contract; the AA assertions are the same law, re-pinned on the new seats (all pairs verified ≥4.5:1) |
| `apps/mobile/src/design/semantic.test.ts` | world-value pins | old pins asserted the r397 crimson sheet (the retired look) |
| `apps/mobile/src/design/type.test.ts` / `ui/text.test.tsx` | world ladder pins; the leading floor test now applies the contract ratios (display/h1 = 1.3, everything else ≥1.35) | the type ladder moved to the contract scale; 1.3 for the two largest rungs IS the contract value (--w-lh-h1/--w-lh-display) |
| `apps/mobile/src/motion/presets.test.ts` | world motion pins (90/160/260/420/700, ease-out family, travel 2dp) | the old pins asserted the r369/r397 motion scale |
| `src/motion/RingProgress.test.tsx` | the `processed()` helper parses rgba() seats | the world line/border tokens are rgba() per the contract (rgb(30 26 60 / 0.10)) |
| `src/brand/Logo.test.tsx`, `ui/boot.test.tsx` | pins the world ink/amber star | the mark's star rides the world signal; the verbatim mark.ts kit (crimson) stays only as the cross-platform asset-parity source and paints NOTHING |
| `src/test/onboarding-a11y.test.tsx` | leading pins 32/64, title 34 | the onboarding body re-keyed to the world lead rung |
| `src/test/design-law.test.ts` (my file) | allowlist ADDITIONS: `src/brand/world.ts` + `src/design/tokens.ts` for raw hex (the new token sources); `src/brand/world.ts` for shadow keys (the press/elevation recipes) | the law's purpose (UI reads usePalette, tokens own the paint) is intact — the token SOURCE moved into the lane |
| `apps/mobile/scripts/build-splash-dark.mjs` + `assets/images/splash-icon-dark.png` | star/stroke colors re-keyed (night ink #F5EFE2, dark amber #F5A93A); PNG regenerated, `--check` byte-green | the dark splash mark follows the world palette |
| `app.config.ts` | splash grounds #FBF6EC/#141126, notification tint amber | first-frame grounds follow the world paper |

## Gates that MOVE ONLY because they assert the OLD LOOK (cross-lane)

| Gate | Status on this branch | Why |
|---|---|---|
| `npm run tokens:check` → `icons:check` (ROOT `scripts/brand/build-app-icons.mjs --check`) | **Fails — but PRE-EXISTING on main since run 47722791698 (Dec 7)**: identical 8-asset drift, identical regen SHAs on main and here | the committed icon PNGs were generated with a different sharp build than CI regenerates with; NOT caused by this branch (verified by stashing this branch's changes and re-running on pristine main). The integrator should re-generate + commit the icons from a CI-matching sharp (`npm run icons` in apps/mobile) — or lane 1 re-keys the root script's grounds to the world palette at the same time |
| `web-parity.test.ts` — the generated layer | rewritten to import `./tokens.generated` directly (generated↔generated parity stays GREEN) + a forward world-contract mirror layer that SKIPS until lanes 1–3 land `frontend/src/styles/tokens/world-contract.css` | the runtime palette is now the world mirror; the generated sheet keeps its own parity job until the integrator re-keys `shared/design-tokens.json` |
| CI `mobile-contract` (schema drift) | **Fails on main too** (main run 47964231776, backend route changed without regen) | backend agent's area; this branch does not touch `src/api/**` |
| repo `CI` workflow other jobs (e2e, license gate, design gates, typecheck-web) | fail on MAIN already | outside lane 4's files entirely |

## Baselines / artefacts this branch does NOT touch
- No pixel-baseline PNGs, no ratchet JSONs, no `DESIGN.md`/`CHANGELOG.md`,
  no lockfiles, no OpenAPI, no `shared/design-tokens.json` (the generated
  `tokens.generated.ts` is byte-identical to main — it is now a parity
  baseline, not the runtime palette).
- No workflows were edited in this slice (the mobile workflows are owned by
  this lane; any edits will come with their own slice + dispatch proof).
