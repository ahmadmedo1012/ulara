#!/usr/bin/env node
/**
 * scripts/gates/typed-router-ratchet.mjs — typed-routes `as never` ratchet.
 *
 * r431 slice 19 (G10). `experiments.typedRoutes` is enabled in
 * apps/mobile/app.config.ts, so tsc should catch a mistyped router
 * destination — except every `router.push("/x" as never)` cast silences
 * exactly that check. Nothing used to stop the cast count creeping up.
 * This gate fails (exit 1) if the count rises above the pinned baseline
 * below; it may only go down (lower BASELINE in the same commit that
 * removes casts).
 *
 * Count method (deterministic, grep-equivalent): one per LINE that
 * matches BOTH patterns, in *.ts / *.tsx under apps/mobile/app and
 * apps/mobile/src, test files excluded:
 *   grep -rn --include='*.ts' --include='*.tsx' --exclude='*.test.*' \
 *     -E '\brouter\.[A-Za-z]+\(' apps/mobile/app apps/mobile/src \
 *   | grep -c 'as never'
 * Test files (*.test.*) are excluded: tests mock the router legitimately
 * (they contribute 0 at the baseline commit anyway). This gate script
 * itself is never scanned — it lives in scripts/gates/, outside both
 * scan roots, and is .mjs (outside the *.ts/*.tsx filter).
 *
 * Baseline: 122, measured 2026-12-15 at commit
 * 7780001a55fc07bb5935dea53cab95e13dec783b (r431 slice 19).
 *
 * Honest limits (same spirit as maestro-coverage.mjs's literal-path
 * rule): only SAME-LINE casts are counted. A cast feeding a router call
 * on a following line — the multiline object-arg form
 * `router.push({\n ... } as never)` — is invisible to this gate by
 * design; so are casts routed through a helper. Wire new destinations
 * typed, or same-line, so the ratchet can see them.
 *
 * Usage:
 *   node scripts/gates/typed-router-ratchet.mjs
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// fileURLToPath — NOT `.pathname`: the pathname stays percent-encoded, so a
// repo dir with non-ASCII characters (e.g. Arabic) resolves to a path that
// does not exist (house rule, see license-gate.mjs).
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCAN_ROOTS = ["apps/mobile/app", "apps/mobile/src"];

// Pinned at 122 on 2026-12-15 @ 7780001a55fc07bb5935dea53cab95e13dec783b
// (see header for the exact grep this mirrors). Lower it in the same
// commit that removes casts; never raise it without a slice decision.
const BASELINE = 122;

function walk(dir, out) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".git") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

const routerCallRe = /\brouter\.[A-Za-z]+\(/;
let count = 0;
const offenders = [];
for (const root of SCAN_ROOTS) {
  const abs = join(ROOT, root);
  if (!existsSync(abs)) {
    console.error(`typed-router-ratchet: RED — 1 problem(s)\nscan root missing: ${root}/`);
    process.exit(1);
  }
  for (const file of walk(abs, []).sort()) {
    if (!/\.(ts|tsx)$/.test(file)) continue;
    const rel = relative(ROOT, file).replace(/\\/g, "/");
    if (rel.includes(".test.")) continue;
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, i) => {
      if (routerCallRe.test(line) && line.includes("as never")) {
        count += 1;
        offenders.push(`${rel}:${i + 1}`);
      }
    });
  }
}

if (count > BASELINE) {
  console.error(
    `typed-router-ratchet: RED — ${count} router 'as never' cast line(s), baseline ${BASELINE} (+${count - BASELINE})\n` +
      `new typed-routes bypass cast(s) landed — type the destination instead of casting (experiments.typedRoutes is on)\n` +
      `recount: grep -rn --include='*.ts' --include='*.tsx' --exclude='*.test.*' -E '\\brouter\\.[A-Za-z]+\\(' apps/mobile/app apps/mobile/src | grep -c 'as never'`,
  );
  process.exit(1);
}
console.log(
  `typed-router-ratchet: GREEN — ${count} router 'as never' cast line(s) in apps/mobile/{app,src} (baseline ${BASELINE} @ 7780001a, 2026-12-15), zero increase`,
);
if (count < BASELINE) {
  console.log(`  note: count dropped below baseline — lower BASELINE to ${count} in scripts/gates/typed-router-ratchet.mjs`);
}
