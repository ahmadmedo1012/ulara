# scripts/audit — the ONE toolkit
Union of the four r405 lane instruments + the p4 sweep probes. Round-numbered
copies (`scripts/art/r405/*`, `scripts/art/r404/*` where superseded) retire into
`scripts/audit/`; lane archives live in `scripts/art/r405/lanes/` until I2-d deletes them.

## Voice (the law: docs/design/voice-law.md)
- `node scripts/audit/voice/scan.mjs [--scope s] [--json] [--ratchet]`
- Thresholds: banned 0 · chunks>140 0 · rhetorical ؟ 0 · em-dash ≤5% · game vocab 0.
- `--ratchet` fails if any area regresses above `voice/ratchet.json` (only-down).

## Click / hit areas (44px floor at every pointer)
- `node scripts/audit/click/audit.mjs --static`
- `node scripts/audit/click/audit.mjs --live --base-url http://localhost:4173 [--viewport 390]`

## Screen atlas + sweeps (unchanged seats)
- `scripts/audit/p4/sweep.ts --mode full --lane <ROLE>` (CI: Product sweep)
- `scripts/audit/p4/probe-*.ts` (keyboard, zoom, forced-colors, reduced-motion)

## JSON schema (one, everywhere)
`{ generatedAt, scope, area, summary: {files, strings, emDash{count,pct,budget}, over140, questionHeadings, exclamations, bannedCount, reviewCount, glossaryDrift}, findings: {…}, perFile: {…} }`
