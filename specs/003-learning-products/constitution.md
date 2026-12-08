# ULARA World-Class Rebuild — Lane 3: Learning Products (Web) — Constitution

- **Source of authority:** the owner brief (world-class rebuild, lanes 1–4, one design contract).
- **Branch:** `world/3-learning-products` (from `origin/main`). Never push to `main`. One ready PR at the end.
- **Lane ownership (disjoint):** `frontend/src/pages/{student,teacher,community,competitions,exams}/**`, `DocumentViewerPage.tsx`, `frontend/src/components/{student,teacher,community,curriculum,account,messages,gamification,feedback,player,pdf,paper,ai,campus}/**`, `frontend/src/styles/{student*,teacher*,player.css,pdf.css,notifications.css,training.css,research.css}`, print/PDF documents (certificates, transcripts, schedules).
- **Shared-file rules:** keep component props/exports/class names; consume lane-1 primitives as they are; page-local components live in my folders; ambiguous file → `docs/world/lane3/REQUESTS.md`, not edits.
- **Never touch:** `backend/**`, `api/**`, Prisma/migrations, `apps/mobile/src/api/**`, lockfiles, `DESIGN.md`, `CHANGELOG.md`, OpenAPI, workflows, pixel baselines/ratchet JSON (lane 1/integrator owns).

## Design contract (binding)
- `frontend/src/styles/tokens/world-contract.css` — byte-for-byte, imported from `student.css`.
- Warm paper + deep ink + amber signal; royal blue links/info only; decorative `--w-shape-*` palette for flat ORIGINAL shapes.
- Pill buttons/chips, cards 22px, feature panels 32px, inputs 16px.
- Tactile controls: `--w-press-*` shadows, 48px control height (44px touch floor), hover lift 1px, press travel 2px, spring release, `--w-ring` focus.
- Every state change animates with contract easing/durations; reduced motion = instant.
- Backgrounds: one continuous system, seamless section joins.
- Phones: native touch scrolling, transform/opacity reveals, safe-area sticky bars, dvh/svh, 60fps.
- Arabic-first type (Baloo Bhaijaan 2 / Readex Pro), contract leading, numerals via the one formatter, no letter-spacing on Arabic.
- Academic calm copy; NO game vocabulary; no invented numbers/fake logos.
- Robust 280→2560px, light+dark, RTL, 200% text, CLS ≤ 0.05, AA contrast, one global focus ring.

## Floor (non-negotiable)
1. Branch builds (`tsc -b && vite build`) at every push; fix at once if not.
2. Behaviour keeps working: login/roles/sessions, routing, forms submit, exams run; behaviour tests stay green.
3. Legal: never copy another site's images/SVG paths/icons/fonts/text/code — study systems, rebuild as ORIGINAL ULARA work.
4. No secrets anywhere; no EAS/release-lane/signing/tag actions.
5. Stay inside the lane; `git diff --name-only origin/main...HEAD` checked before every push.

## Process law
- Old gates are tools not bosses inside the lane; moved gates/baselines documented in `docs/world/lane3/GATE-NOTES.md` (integrator re-pins).
- Tests that only assert the old look AND live in my files: rewrite or delete.
- Conventional commits (`feat(world)`, `refactor(css)`, `fix(ui)`).
- Finished = `tasks.md` zero unchecked boxes + converge = Converged + two fresh-eyes review rounds ≥ 9/10 per family + `docs/world/lane3/FINAL.md` with `WORLD-LANE3-FINAL`.
