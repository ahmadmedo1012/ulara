# scripts/audit — the ONE toolkit
Union of the four r405 lane instruments + the p4 sweep probes. Round-numbered
copies (`scripts/art/r405/*`, `scripts/art/r404/*` where superseded) retire into
`scripts/audit/`; lane archives live in `scripts/art/r405/lanes/` until I2-d deletes them.

## Voice (the law: docs/design/voice-law.md)
- `node scripts/audit/voice/scan.mjs [--scope s] [--json] [--ratchet]`
- Thresholds: banned 0 · chunks>140 0 · rhetorical ؟ 0 · em-dash ≤5% · game vocab 0.
- `--ratchet` fails if any area regresses above `voice/ratchet.json` (only-down).

## Motion & scroll probes (runtime truth, ULARA or a reference)
- `npx tsx scripts/audit/motion-probe.mjs --url / --sample ".w2-story-pin,h1" --ms 1200`
  CDP animation census + per-frame transform/opacity/clip-path curve fit (settle ms,
  overshoot %, normalized progress) + frame deltas and long tasks (add `--throttle 4`).
  Hard-fails on a layout-prop animation (pass `--allow kh-word-in:top` for the documented
  inline-tile carve-out) or a duration off the house vocabulary; add `--strict-frames`
  to gate on p95. `--url` accepts an absolute reference URL; `--out` writes JSON.
- `npx tsx scripts/audit/scroll-probe.mjs --url / --scrolls 8 --throttle 4 --resize 1440x900,390x844,844x390`
  real wheel / touch scroll: distance, settle ms, overshoot, back-travel, frame deltas,
  long tasks. With `--resize`, scans each sticky seat's actual pin range, refines both
  edges, checks the seat sits at its stick line inside and is free outside, and checks
  the same-size restore reproduces the baseline pin range (pin jumps reported in px).
  Hard-fails on horizontal overflow, a pin failure, or p95 > 34 ms under throttle.

## Click / hit areas (44px floor at every pointer)
- `node scripts/audit/click/audit.mjs --static`
- `node scripts/audit/click/audit.mjs --live --base-url http://localhost:4173 [--viewport 390]`

## Screen atlas + sweeps (unchanged seats)
- `scripts/audit/p4/sweep.ts --mode full --lane <ROLE>` (CI: Product sweep)
- `scripts/audit/p4/probe-*.ts` (keyboard, zoom, forced-colors, reduced-motion)

## JSON schema (one, everywhere)
`{ generatedAt, scope, area, summary: {files, strings, emDash{count,pct,budget}, over140, questionHeadings, exclamations, bannedCount, reviewCount, glossaryDrift}, findings: {…}, perFile: {…} }`
