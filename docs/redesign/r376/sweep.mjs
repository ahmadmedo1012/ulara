#!/usr/bin/env node
/**
 * `node docs/redesign/r376/sweep.mjs …` — the documented entry point.
 *
 * The sweep itself is sweep.impl.mts because it imports the hermetic e2e
 * fixtures (frontend/tests/e2e/fixtures/*.ts) — the same single source of
 * truth the Playwright suite uses. Node cannot import those without a
 * type-stripping loader, and the repo already ships `tsx` as a root dev
 * dependency, so this shim spawns it instead of duplicating the fixtures.
 *
 * D05 (r379): the implementation measures the real scroll container
 * (.content in role shells) and writes per-role density rankings
 * (`densityByRole`) plus a P2 `crowded` finding per crowded cell into the
 * JSON report (--out, default sweep-report.json).
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const impl = fileURLToPath(new URL('./sweep.impl.mts', import.meta.url));
const result = spawnSync('npx', ['--no-install', 'tsx', impl, ...process.argv.slice(2)], {
  stdio: 'inherit',
  cwd: fileURLToPath(new URL('../../..', import.meta.url)),
});
process.exit(result.status ?? 1);
