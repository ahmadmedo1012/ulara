# Analyze — 012 learning-living convergence pass

Cross-check spec ↔ plan ↔ tasks ↔ implementation against the constitution:

1. **Contract fidelity** — contract files byte-for-byte (repaired one line-wrap
   artifact in the pasted `linear()` values, `0␊9892` → `0.9892`); entry import placed
   per §4 (lane entry CSS, right after the world contract). ✔
2. **One physical language** — grep of the branch diff: no new `cubic-bezier`, no `ease`
   keyword, no raw durations; only `--life-*` / `--motion-*` / `--t-*` tokens. Press-in
   uses the sheet's micro token; the release settles on the spring. ✔
3. **Transform/opacity only** — the one layout-animating offender found in the lane
   (player fills' inlineSize) was converted, not added to. `insetInlineStart` writes
   that remain (exam qmap marks, ruler head) are static positioning, never animated.
   Review r1 also caught an invalid `transform-origin: inline-start` in the world sheet
   (computed to center) — repaired to the physical-origin + `[dir=ltr]` twin idiom. ✔
4. **Restraint by context** — exam/grading/admin: response tier only; zero ambient
   groups shipped anywhere in the lane; the r387 `.is-scrolling` snap now also covers
   the choice rows and the time rail; nothing animates while body text is read
   (entrances are seen-once, settle ≤ ~1.1s, and never re-run on scroll). ✔
5. **Arabic typography** — no letter-splitting, no letter-spacing on Arabic, no per-glyph
   transforms; all motion is on block/row containers. ✔
6. **Reduced motion** — every path collapses via contract tokens + existing global RM
   kills; the arm class is never added under RM (static sheet); state remains readable
   (color/ARIA). Contract RM-block gaps (stagger-max, breathe band) are lane-1 requests. ✔
7. **Tests & gates** — dashboard 37, exam/messages 82 green per slice; full suite
   3314/3314 + stylelint (0 errors in lane files) + tsc + build recorded in FINAL.md;
   class-name pins untouched. ✔
8. **Lane boundaries** — `git diff --name-only origin/main...HEAD` re-checked before
   every push: only lane-owned files + the contract's own three files + lane docs/specs. ✔
9. **One entrance per container** — review r1 caught the page-enter root fade composing
   with the cascades; pages owning LIFE groups now suppress it (scoped `:has` override;
   polish.css untouched) and groups pre-arm (`life-arm`) before first paint so nothing
   flashes and nothing is ever hidden without JS arming it. ✔

Convergence: **Converged** (remaining scope documented in FINAL.md, not silently
dropped).
