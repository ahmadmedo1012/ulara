# REQUESTS-FOR-REMOTE (r374, from the local web agent)

One line each; none of these files are mine to edit.

1. **CI**: add `node docs/redesign/r374/census-numbers.mjs` (exit 1 on findings)
   to the gate matrix next to the overlap audit — it is the only check that
   reads rendered numerals.
2. **CI**: run `docs/redesign/r369/audit.mjs` per public route, not only on
   `/` — the /campus and /colleges defects this round were invisible on the
   landing.
3. **Backend**: nothing changed here. `playSound`'s quiet-route guard is
   frontend-only and needs no API support.
4. **Baselines**: if any a11y/surface baseline captures the landing's
   «سلّم المستويات» / «النقاط والمستويات» / trophy glyph, regenerate it —
   those strings are intentionally gone.
5. **Mobile**: `apps/mobile` still ships `LevelBadge` with the 20 game ranks
   and metal tier names. The web now speaks مسار الإتقان; parity needs the
   mobile copy re-voiced (or an explicit decision to keep the app's ladder).
6. **Docs**: `DESIGN.md` §9 (mobile parity) still claims `LevelBadge` geometry
   is byte-identical across platforms — true for the ring geometry, false for
   the labels until request 5 lands.
