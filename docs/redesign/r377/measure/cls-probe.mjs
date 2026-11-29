#!/usr/bin/env node
/**
 * `node docs/redesign/r377/measure/cls-probe.mjs …` — the documented
 * entry point for the r377 CLS instrument.
 *
 * The probe itself is cls-probe.impl.mts because it imports the hermetic
 * e2e fixtures (frontend/tests/e2e/fixtures/*.ts) — the same single
 * source of truth the Playwright suite uses. Node cannot import those
 * without a type-stripping loader, and the repo already ships `tsx` as
 * a root dev dependency, so this shim spawns it instead of duplicating
 * the fixtures. (Same pattern as docs/redesign/r376/sweep.mjs.)
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const impl = fileURLToPath(new URL('./cls-probe.impl.mts', import.meta.url));
const result = spawnSync('npx', ['--no-install', 'tsx', impl, ...process.argv.slice(2)], {
  stdio: 'inherit',
  cwd: fileURLToPath(new URL('../../..', import.meta.url)),
});
process.exit(result.status ?? 1);
