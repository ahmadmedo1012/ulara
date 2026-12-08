# Lane 2 — GATE-NOTES (gates moved by the world rebuild, for lane 1 to re-pin)

| Gate / pin | Move | Why |
|---|---|---|
| `scripts/check-raw-css.sh` + stylelint ratchets | findings ADDED by `styles/landing/world.css`, `world-pages.css` | world contract uses `--w-*` tokens and px-anchored values; the old `--sp-*` ladder doesn't apply to the world root (re-anchor below) |
| type-gate (r324) | 2 seats carry `/* type-gate: allow */` markers (`.w2-principles-list h3`, `.w2-footer-col h3`) + 3 clamp seats | the gate's ROOT_PX model assumes the app fluid root; the world contract re-anchors its pages to a 16px root (see REQUESTS) |
| `landing.css` "stay rule-free" stub rule | superseded | world/2 made it the public CSS entry (contract import + world sheets); enumerated path unchanged |
| `landing-funnel.test.tsx` | re-pinned to `.w2-*` | same behaviour counts (5 register + 5 login doors), new surface |
| `r162-ux-cohesion.test.tsx` | `.andrew-root` → `.w2-root` | old-look selector, same theme-store assertions |
| `r170d-a11y-pins.test.tsx` | `.andrew-menu` → `.w2-menu`, new section labels | old-look selector, same keyboard contract |
| r394 transition contract | PASSING (geometry no longer mutates in `:focus-visible`) | fixed in lane files |
| deadcode ceilings | the andrew band set + InkPlate no longer mount on `/` (files stay, compile, unmounted) | retired surface; safe to delete at integration |
| bundle ceilings | landing entry stays lean (footer lazy, no three.js, no Lenis) | rebuild removed Lenis/three from the public route |
| pixel baselines / ratchet JSON | NOT regenerated (lane 1 owns) | — |
| `r177`/`r323` brand favicon pins | PASSING — the experimental amber favicon was REVERTED to the canonical mark | brand closure is the integrator's call |
| 404 way-back funnel section | still asserts `.p369-t5/.w369-btn-primary` (the DOM is unchanged) | re-pin to w2 edge sheet at integration |
