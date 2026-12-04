# Public sweep — measured 2026-12-04 (container bootstrap)

Instrument: `oil-ui/scripts/shoot.mjs <route> --size desktop,mobile --wait 2200`
against the local production build (`vite preview` on 5310). The backend is not
running in this workspace, so every `/api/*` call returns 500 — the pages were
therefore reviewed **in their honest error/empty state**, which is itself a state
the skills require to be designed.

| route | desktop 1440 | mobile 390 | notes |
|---|---|---|---|
| `/help` | clean | clean | 0 console errors, 0 overflow, 0 failed images, 0 leading |
| `/vision` | clean | clean | |
| `/capabilities` | clean* | clean* | *orphan comma at 1440 — fixed, see below |
| `/competitions` | clean | clean | |
| `/auth` | clean | clean | demo-accounts panel runs past the 390 fold (scrollable; see defects) |
| `/legal` | clean | clean | |
| `/campus` | clean | clean | |
| `/colleges` | 4 problems | 4 problems | `GET /api/v1/colleges → 500` (no backend here) — page renders its error state |

## Fixed in this sweep

1. **Capabilities `/capabilities` — orphaned Arabic comma.** At 1440 the title
   `قدرات موثَّقة، لا ادّعاءات` broke *before* the comma, so the second line opened
   with `،`. The comma now rides inside the emphasised span
   (`<Em>موثَّقة،</Em>`), and the re-shoot at 1440 shows line 2 as `لا ادّعاءات`
   only.
2. **Every public title — descender/ascender collision.** `.w369-h2` used
   `line-height: 1.06`; on a two-line Arabic display title the descenders of line
   one met the ascenders of line two (visible on `/capabilities` and
   `/colleges`). It now rides `var(--lh-tight)` (1.12), the token floor the
   tokens sheet itself documents for Arabic display.
3. **The hand-drawn underline crossed into the next line.** `.w369-underline`
   hung `-8px` below the emphasis box and its 8–16px stroke landed inside the
   second line; it now sits at `inset-block-end: 0` inside the word's own padding
   seat, at `clamp(6px, 1.1vw, 12px)`.
4. Re-shot `/` after (3): home still clean on both viewports (the underline is
   used in the hero).

## Open (measured, not fixed yet)

| # | where | defect | next step |
|---|---|---|---|
| P1 | `/colleges` 1440 | the CTA title's top is clipped by a straight edge at the band's top (`مؤسستك` loses the mark above `س`) | needs a DOM/stacking probe: an ancestor's clip or a negative offset, not the title's own line-height |
| P2 | `/auth` 390 | the «حسابات تجريبية» panel runs past the fold and its last row is cut mid-list | give the panel a max-block-size + its own scroll, or collapse it behind a disclosure on ≤ 480 |
| P2b | `/contact` 390 (all public pages) | the shared reading chip «القسم N من M» floated over the first article paragraph — content obstruction | **FIXED**: `.ula-spine--public .ula-spine-chip` is retired at ≤700 (the landing's own jar rule), rail kept; re-shot `/contact` 390 clean |
| P4 | `/404` 390 | the error plate (`gfx-arch-plate` + the `not-found` line scene) reads as ~230px of near-empty arch at phone scale — the scene occupies a small fraction of its own plate, so the first screen is dominated by blank paper before the message. The «؟» square is PageHead's `n` seat (intentional), not a stray element. The third action sits below the fold (scroll, not a clip) | design call: scale the plate down at ≤700 and let the drawn scene fill ≥60% of it (or host the state art/mascot at phone scale) — needs the owner's eye, recorded rather than guessed |
| P3 | `/colleges` all | with the API down the page shows a retry error state; the state's copy and the «مساحة العرض» framing need a calm-academic pass | design the error-state contract together with P1 |
