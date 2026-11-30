#!/usr/bin/env node
/**
 * scripts/gates/coverage-inventory.mjs — REVIEW inventory (NOT line coverage).
 *
 * r382 L3. Counts, from the working tree only (dependency-free: fs/path):
 *   1. page TSX files under frontend/src/pages (**​/*.tsx)
 *   2. how many of them have no DIRECT test import (a test file under
 *      frontend/tests/** or frontend/src/** that relatively imports the
 *      page module; barrel re-exports do not count as direct)
 *   3. mobile feature-parity table row statuses in
 *      apps/mobile/docs/feature-parity.md (✅ implemented · 🧩 device
 *      pending · 🚫 unsupported · ⚠️ simulated · 🔗 external-config)
 *
 * The gate FAILS on category regressions:
 *   · implemented (✅) count decreases, or any other category increases
 *   · a NEW page file appears with no direct test import
 *   · the set of untested pages grows vs the baseline
 * and PASSES otherwise (improvements are always allowed).
 *
 * This is a review inventory, not line coverage: it does not measure
 * what fraction of any page's lines execute. Do not quote it as coverage.
 *
 * Usage:
 *   node scripts/gates/coverage-inventory.mjs            # gate vs baseline
 *   node scripts/gates/coverage-inventory.mjs --write-baseline   # re-pin
 *   node scripts/gates/coverage-inventory.mjs --json             # inventory only
 *
 * Re-pinning ("--write-baseline") requires a measured reason recorded in
 * the committing message — the baseline file carries `measuredAt` and the
 * commit reason in its header comment field.
 */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASELINE_PATH = join(ROOT, 'scripts', 'gates', 'coverage-inventory-baseline.json');
const PARITY_PATH = join(ROOT, 'apps', 'mobile', 'docs', 'feature-parity.md');
const PARITY_KEYS = [
  ['✅', 'implemented'],
  ['🧩', 'devicePending'],
  ['🚫', 'unsupported'],
  ['⚠️', 'simulated'],
  ['🔗', 'externalConfig'],
];

function walk(dir, exts) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, exts));
    else if (exts.some((x) => e.name.endsWith(x))) out.push(p);
  }
  return out;
}

function inventory() {
  const pages = walk(join(ROOT, 'frontend', 'src', 'pages'), ['.tsx']).sort();
  const tests = [
    ...walk(join(ROOT, 'frontend', 'tests'), ['.ts', '.tsx']),
    ...walk(join(ROOT, 'frontend', 'src'), ['.test.ts', '.test.tsx']),
  ];

  // For every test file, resolve its relative imports to repo-relative
  // module paths (extensionless), then match pages against them.
  const imported = new Set();
  const importRe = /from\s+['"]([^'"]+)['"]/g;
  for (const t of tests) {
    const text = readFileSync(t, 'utf8');
    let m;
    while ((m = importRe.exec(text)) !== null) {
      const imp = m[1];
      if (!imp.startsWith('.')) continue;
      const abs = resolve(dirname(t), imp);
      imported.add(relative(ROOT, abs).replace(/\\/g, '/'));
    }
  }

  const missing = [];
  for (const p of pages) {
    const relNoExt = relative(ROOT, p).replace(/\.tsx$/, '').replace(/\\/g, '/');
    if (!imported.has(relNoExt) && !imported.has(relNoExt + '.tsx')) {
      missing.push(relative(ROOT, p).replace(/\\/g, '/'));
    }
  }

  const parity = { implemented: 0, devicePending: 0, unsupported: 0, simulated: 0, externalConfig: 0 };
  let parityRows = 0;
  for (const line of readFileSync(PARITY_PATH, 'utf8').split('\n')) {
    if (!line.trim().startsWith('|')) continue;
    for (const [emoji, key] of PARITY_KEYS) {
      if (line.includes(emoji)) {
        parity[key] += 1;
        parityRows += 1;
        break;
      }
    }
  }

  return { pagesTotal: pages.length, pagesWithoutDirectTestImport: missing.length, missingTestImport: missing, parity, parityRows };
}

function main() {
  const args = process.argv.slice(2);
  const inv = inventory();

  if (args.includes('--json')) {
    console.log(JSON.stringify(inv, null, 2));
    return 0;
  }
  if (args.includes('--write-baseline')) {
    const baseline = {
      _comment: 'REVIEW inventory baseline (not line coverage). Re-pin only with a measured reason in the commit message.',
      measuredAt: new Date().toISOString(),
      ...inv,
    };
    writeFileSync(BASELINE_PATH, JSON.stringify(baseline, null, 2) + '\n');
    console.log(`baseline written (${inv.pagesWithoutDirectTestImport} pages without direct test import, parity ${JSON.stringify(inv.parity)})`);
    return 0;
  }

  if (!existsSync(BASELINE_PATH)) {
    console.error('coverage-inventory: baseline missing — run with --write-baseline (measured, in the same commit)');
    return 2;
  }
  const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
  const failures = [];

  if (inv.parity.implemented < baseline.parity.implemented) {
    failures.push(`parity implemented decreased: ${baseline.parity.implemented} → ${inv.parity.implemented}`);
  }
  for (const [, key] of PARITY_KEYS) {
    if (key === 'implemented') continue;
    if (inv.parity[key] > baseline.parity[key]) {
      failures.push(`parity ${key} increased (regression): ${baseline.parity[key]} → ${inv.parity[key]}`);
    }
  }
  const baselineMissing = new Set(baseline.missingTestImport ?? []);
  const newUntested = inv.missingTestImport.filter((p) => !baselineMissing.has(p));
  if (newUntested.length > 0) {
    failures.push(`new page(s) without direct test import: ${newUntested.join(', ')}`);
  }
  if (inv.pagesWithoutDirectTestImport > baseline.pagesWithoutDirectTestImport) {
    failures.push(`pages without direct test import increased: ${baseline.pagesWithoutDirectTestImport} → ${inv.pagesWithoutDirectTestImport}`);
  }

  console.log(`coverage-inventory (REVIEW inventory, not line coverage)`);
  console.log(`  pages: ${inv.pagesTotal}; without direct test import: ${inv.pagesWithoutDirectTestImport} (baseline ${baseline.pagesWithoutDirectTestImport})`);
  console.log(`  parity rows: ${inv.parityRows}; ${JSON.stringify(inv.parity)}`);
  if (failures.length > 0) {
    for (const f of failures) console.error(`✗ ${f}`);
    return 1;
  }
  console.log('✓ no category regressions');
  return 0;
}

process.exit(main());
