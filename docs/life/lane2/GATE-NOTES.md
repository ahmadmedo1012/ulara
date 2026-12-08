# GATE-NOTES — lane 2 (life round)

Marker: **LIFE-LANE2-GATE-NOTES**. The shared gate FILES were never edited;
everything below is a recorded encounter or a note for the owning lane.

1. **motion-tokens gate vs loop durations** — the gate bans raw `ms/s` in
   transition/animation declarations and whitelists only canonical token
   files. The ambient loop band (9–26s) and demo loops (8–9s) live in custom
   property definitions (`--drift-far/mid/near`, `--demo-loop`) which the
   gate audits at definition sites. PASS without touching the gate; see
   DECISIONS D4.
2. **raw-css gate (TYPE/RADIUS/SPACING)** — all new CSS rides `--w-s*`,
   `--w-r-*`, `--w-fs-*` tokens; three spacing-gate allows in plates.css are
   pre-existing documented clamps. PASS (0 violations).
3. **pixel-baseline check** — NO baseline PNGs regenerated. Changed cells to
   expect (listing only): landing hero (word spans + art layers), product
   windows (ring, count-ups, toast, stagger), auth card entrance + panel
   art, 404/403/500/maintenance scene arrival, /__plates new «الأنماط
   الحية» block + caption baselines, /__brand motion exhibit section, /app
   new section 01 + renumbered bars 1..8.
4. **`assets.test.ts` import-order pin** — `main.tsx` (lane 1) untouched;
   life-contract.css is imported by LANE-2 entry sheets only (landing.css,
   world-pages.css, world-auth.css, illustrations.css, brand/edge-life.css).
5. **r162 pin "no ThemeToggle on landing"** — cost one review round: a dark
   capture via `prefers-color-scheme` emulation shows light; dark keys on
   `html[data-theme=dark]` and is genuinely dark (ground RGB(20,17,38)
   measured). Note for future reviewers: set the attribute, not the media
   query.
6. **Check-colors/raw-css CI lag** — CI jobs can lag behind pushes; local
   runs of `scripts/check-{motion-tokens,raw-css,colors}.sh` all PASS at tip
   `87f86336`.
7. **Performance honesty** — the sandbox rasterises in SOFTWARE; absolute
   fps was never claimed. Evidence used: relative frame diffs, long-frame
   absence by construction (transform/opacity only), bundle deltas (below),
   CLS: the one measured reflow (plates 910→1200px) was fixed and
   re-verified cold=settled. The 4×-CPU p95-frame budget was NOT measured on
   real hardware in this environment — flagged honestly to the owner.
8. **Build incident (fixed in-branch)** — one push (`b0218967`) briefly
   carried a broken build (edge-life.css @import paths relative to
   styles/brand/); fixed in the very next commit (`9d7f6058`) and the rule
   "build exits 0 before every push" was enforced afterwards. Recorded here
   for honesty; net history is green at every later tip.
