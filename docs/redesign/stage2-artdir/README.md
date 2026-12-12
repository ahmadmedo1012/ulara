# Stage 2 art direction — three prototypes, one winner

Real Arabic copy, current world-contract palette (paper/ink/amber, royal links only).
Shots: `shots/proto-{a,b,c}-1440.webp` (1440, light). Implementation batch rides the
winner on the landing hero + Pillars section, CSS-only via `--w-*` tokens.

| Criterion (1–5) | A · Academic Editorial | B · Architectural Acad. Tech | C · Modern Academic Instrument |
|---|---|---|---|
| Distinctiveness | 4 — folio rules, ledger stats, ruled columns | 5 — blueprint grid, plates, FIG labels | 4 — readout panel, ticks, flat plates |
| Arabic type | 3 — Amiri display wraps awkwardly («في» alone), underline breaks | 4 — Kufi/sans holds, mark highlight breaks joining rhythm | 4 — keeps measured Jomhuria hero; tabular readouts |
| Hierarchy | 4 — strong folio/stat ledger | 3 — grid competes with headline | 5 — label → statement → readout → doors |
| Mobile | 3 — ruled columns collapse thin | 3 — grid density must drop | 5 — panel stacks, cards single-column |
| A11y | 4 — ink on paper, amber-text only | 3 — shape fills behind numerals need care | 5 — all pairs ride contract AA seats |
| Maintainability | 2 — font swap invalidates hero geometry/e2e pins | 3 — new grid/plate system to maintain | 5 — CSS-only over existing sheets, no contract edits |

## Pick: C — Modern Academic Instrument

Rationale: the existing hero already owns an illustrated sky, a stat strip and
floating cards — C turns those exact parts into instruments (eyebrow → labelled
rule, stats → readout ledger with an amber tick, cards → flat plates without
tilt/pin) instead of replacing the surface. B's FIG-label discipline and A's
ledger stats are grafted on in miniature; B's full blueprint and A's serif
swap stay on the shelf. No `world-contract.css` additions were needed, so the
four-lane byte-identity is untouched.
