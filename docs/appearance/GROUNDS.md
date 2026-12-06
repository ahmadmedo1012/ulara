# W3 — grounds, patterns, shapes: the one vocabulary (verified + documented)

## The system (verified token-only)
- ONE ground family: `--grad-band-*` bands + `.gfx-ground-01/02` page grounds + `--pattern-wave/--pattern-grid/--pattern-dots` tiles + the arch/plate shapes (`--shape-arch-corner`, `--shape-r-plate`, 22px radius law) — all defined on the token layer (graphics-system.css + tokens.css). A grep for non-token background colours across the ground/landing/shell sheets returns ZERO literals: every ground, band and pattern composes from tokens in both themes by construction.
- Ornament enter/leave rule (already enforced on main by the r394 stop grammar + reveal choreography): ornaments are scroll-bound, compositor-only (transform/opacity), enter once when their seat enters, leave by the seat's own rung — never restart on scroll-stop (web-reveal fix), never re-animate under reduced motion, never in the a11y tree (pseudo-elements/pattern tiles only).

## Gates run on this branch (fresh, post-rebase)
- seam-audit (r394 instrument): **boundaries=0, overBudget=0** — no visible seams or clipped shape joins on the audited routes (one probe-internal canvas skip on the non-route path `/app`; product surfaces unaffected).
- p4 sweep --slice (28 cells, includes CLIPPED-TEXT + soft-clip + page-overflow + blank-page detectors): **P0=0, P1=0**; P2=44 advisory (28 RADIUS_OR_SHADOW = the pill/plate radius inventory — the identity's 9999px pills and plate radii catalogued by design; 16 DENSITY_CROWDING = role-dashboard information density → handled in W10, where recomposition belongs).
- The 44 RADIUS_OR_SHADOW "findings" are the materials census (count of radius/shadow-bearing elements per cell), not defects — the samples are the identity's own pill buttons and KPI plates.
