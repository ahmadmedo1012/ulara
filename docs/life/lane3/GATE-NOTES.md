# LANE 3 — GATE-NOTES.md — gate files, ratchets, and baselines (never edited)

Lane 3 did not touch any shared gate file or generated artefact (lane 1 / integrator
ownership). Notes for the integrator:

1. **Pixel baselines (`pixel-baseline/check`):** PNGs NOT regenerated (per brief). Cells
   altered at the ENTRANCE WINDOW only — settled frames are pixel-identical because
   every animation ends at identity (opacity 1 / transform none / scaleX(real value)):
   - `student-dashboard-*` (390/1280 × light/dark): sections/rows cascade in the first
     ~1.1s after mount; `life-draw-run` class added to meters (no rest-state style).
   - `student-online-exams-*`: at-rest identical; the time rail now eases between 1s
     ticks (a screenshot mid-second may catch a 1–2% offset of consumed fraction).
   - Lecture-player cells: fills render via scaleX — at 0% and 100% geometry identical;
     mid-playback sub-pixel AA differences possible.
2. **check-motion-tokens:** all new CSS rides `--life-*` contract tokens or the sheet's
   own `--motion-*`/`--t-*` tokens; delays are `calc()` of tokens; no raw
   cubic-bezier, no `ease` keyword, no `transition: all`, no layout-property animation
   (the player's old inlineSize fill was REMOVED). The exam shorthand re-listing is
   documented in DECISIONS D3 — it preserves, not weakens, the r387 discipline.
3. **check-colors / raw-css:** zero raw colors added (tokens + existing color-mix only);
   zero `!important` added; new rules live in a new appended `@layer pages` block of
   `styles/student.css` (append-only respected) and additive blocks in `player.css`.
   One deliberate exception (review r2): the page-enter retirement for LIFE-owning
   pages lives in an appended `@layer overrides` block at the END of student.css —
   polish.css's page-enter is itself in `@layer overrides`, and the constitution's
   layer order (overrides > pages) means no pages-layer rule could ever retire it
   (r1's pages-layer attempt was empirically dead CSS). polish.css remains untouched;
   adjudication in REQUESTS item 9.
4. **stylelint:** `npm run lint:css` run on the branch — result recorded in FINAL.md.
   `no-duplicate-selectors` is per-stylesheet: the re-declared exam selectors live in
   student.css, distinct from their patterns.css originals.
5. **Behaviour tests:** dashboard (37), exam/messages (82) suites green at each push;
   full vitest run recorded in FINAL.md. Class-name pins untouched (additive classes:
   `life-in`, `life-draw-run`, `data-life-*` attributes only).
6. **Spec Kit CLI:** install not reachable in this sandbox (see DECISIONS D7) — the
   pipeline was executed by hand; `.specify/` untouched (lane 1 owns it).
7. **CI lag:** pixel-check/product-sweep/deploy-smoke may lag behind pushes — preview
   verification recorded in FINAL.md as far as this sandbox could see it.
