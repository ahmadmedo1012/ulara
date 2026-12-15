#!/usr/bin/env node
/**
 * scripts/gates/maestro-coverage.mjs — Maestro flow coverage ratchet.
 *
 * r431 slice 11. Nothing used to stop a flow under apps/mobile/.maestro/
 * from being referenced by NO workflow and NO script (deep-link-guard.yaml
 * shipped exactly that way in r430, slice 10 found it by grep). This gate
 * enumerates apps/mobile/.maestro/*.yaml and fails (exit 1) on any flow
 * that is neither:
 *   1. referenced — its literal path form `.maestro/<flow>.yaml` appears
 *      in .github/workflows/*, apps/mobile/scripts/** (capture-device.sh
 *      lives at scripts/capture/, soak-run.sh at scripts/), or scripts/**
 *      (this gate itself excluded — it names every allowlisted flow), or
 *   2. allowlisted below, with one honest reason per entry.
 *
 * Two extra ratchet teeth, so the allowlist cannot rot silently:
 *   · an allowlisted flow that IS referenced now fails (remove the entry),
 *   · an allowlisted flow that no longer exists fails (remove the entry),
 *   · a literal `.maestro/<flow>.yaml` reference to a missing flow fails
 *     (dangling reference — e.g. a referenced flow renamed away).
 *
 * Literal path-form references only: a dynamically constructed path
 * (`.maestro/role-$ROLE.yaml`) is invisible to this gate by design — wire
 * flows with literal paths, or allowlist them with a reason.
 *
 * Script reachability is explicitly OUT of this gate's scope: a flow
 * referenced only by a script counts as referenced even if no workflow
 * calls that script. (Slice-19 footnote, now closed: ci-visual-r373.sh
 * referenced ci-visual-r373/shots-dark/check-numerals while itself having
 * no workflow caller; it is wired into mobile.yml Lane B since slice 19.
 * If it is ever unwired again, this gate alone will not notice.)
 *
 * Usage:
 *   node scripts/gates/maestro-coverage.mjs
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// fileURLToPath — NOT `.pathname`: the pathname stays percent-encoded, so a
// repo dir with non-ASCII characters (e.g. Arabic) resolves to a path that
// does not exist (house rule, see license-gate.mjs).
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const FLOW_DIR = join(ROOT, "apps", "mobile", ".maestro");
const SELF = "scripts/gates/maestro-coverage.mjs";
// Every tree a flow invocation can legitimately live in. Docs do NOT count:
// a mention in prose runs nothing on a device.
const SCAN_ROOTS = [".github/workflows", "apps/mobile/scripts", "scripts"];

// Inline allowlist: flow filename -> why no workflow/script runs it.
// One honest reason per entry; a flow wired into CI must leave this list
// (the gate fails while an entry is referenced or missing).
const ALLOWLIST = {
  "check-offline.yaml":
    "manual-device: header contract needs adb airplane-mode toggles OUTSIDE the flow, mid-run; " +
    "no script interleaves them — ci-visual-r373.sh step [4] covers offline via adb + uiautomator instead",
  "first-open.yaml":
    "superseded-by-smoke-role: smoke-role.yaml step 1 (clearState launch -> Welcome scroll/assert) " +
    "is the same cold-open proof, run by the mobile.yml smoke loops",
  "role-owner.yaml":
    "superseded-by-smoke-role: smoke-role.yaml -e EMAIL/PASSWORD/ROLE runs the same login -> dashboard -> " +
    "tabs -> settings deep link -> logout journey for OWNER in the mobile.yml smoke loops",
  "role-quality.yaml":
    "superseded-by-smoke-role: smoke-role.yaml -e EMAIL/PASSWORD/ROLE runs the same login -> dashboard -> " +
    "tabs -> settings deep link -> logout journey for QUALITY in the mobile.yml smoke loops",
  "role-registrar.yaml":
    "superseded-by-smoke-role: smoke-role.yaml -e EMAIL/PASSWORD/ROLE runs the same login -> dashboard -> " +
    "tabs -> settings deep link -> logout journey for ADMIN (registrar@test.ly) in the mobile.yml smoke loops",
  "role-student.yaml":
    "superseded-by-smoke-role: smoke-role.yaml -e EMAIL/PASSWORD/ROLE runs the same login -> " +
    "main tabs -> profile/settings -> logout journey for STUDENT in the mobile.yml smoke loops",
  "role-teacher.yaml":
    "superseded-by-smoke-role: smoke-role.yaml -e EMAIL/PASSWORD/ROLE runs the same login -> " +
    "main tabs -> profile/settings -> logout journey for TEACHER in the mobile.yml smoke loops",
  "verify-owner-countup.yaml":
    "manual-device-capture: r372 one-off Owner CountUp verify (login -> dashboard -> takeScreenshot); " +
    "the digit-ink guard now lives in ci-visual-r373.sh (guard_digit_nodes) against ci-visual-r373.yaml",
};

function walk(dir, out) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".git") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

if (!existsSync(FLOW_DIR)) {
  console.error(`maestro-coverage: RED — 1 problem(s)\nflow directory missing: apps/mobile/.maestro/`);
  process.exit(1);
}
const flows = readdirSync(FLOW_DIR)
  .filter((f) => f.endsWith(".yaml"))
  .sort();
const flowSet = new Set(flows);

// literal `.maestro/<flow>.yaml` references, per referencing file
const refRe = /\.maestro\/([A-Za-z0-9][A-Za-z0-9._-]*\.yaml)\b/g;
const referencedBy = new Map(); // flow name -> Set<repo-relative file>
for (const root of SCAN_ROOTS) {
  const abs = join(ROOT, root);
  if (!existsSync(abs)) continue;
  for (const file of walk(abs, [])) {
    const rel = relative(ROOT, file).replace(/\\/g, "/");
    if (rel === SELF) continue;
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(refRe)) {
      if (!referencedBy.has(m[1])) referencedBy.set(m[1], new Set());
      referencedBy.get(m[1]).add(rel);
    }
  }
}

const problems = [];
for (const [name, files] of [...referencedBy.entries()].sort()) {
  if (!flowSet.has(name)) {
    problems.push(`dangling reference: .maestro/${name} referenced by ${[...files].sort().join(", ")} but no such flow exists`);
  }
}
for (const name of Object.keys(ALLOWLIST).sort()) {
  if (!flowSet.has(name)) {
    problems.push(`stale allowlist entry: ${name} is allowlisted but the flow does not exist — remove the entry`);
  } else if (referencedBy.has(name)) {
    problems.push(
      `stale allowlist entry: ${name} is allowlisted (${ALLOWLIST[name]}) but is now referenced by ${[...referencedBy.get(name)].sort().join(", ")} — remove the entry`,
    );
  }
}
const orphaned = flows.filter((f) => !referencedBy.has(f) && !(f in ALLOWLIST));
for (const f of orphaned) {
  problems.push(`orphaned flow: apps/mobile/.maestro/${f} is referenced by no workflow/script and is not allowlisted`);
}

if (problems.length) {
  console.error(`maestro-coverage: RED — ${problems.length} problem(s)\n${problems.join("\n")}`);
  process.exit(1);
}
const allowlistedCount = flows.filter((f) => f in ALLOWLIST).length;
console.log(
  `maestro-coverage: GREEN — ${flows.length} flows, ${flows.length - allowlistedCount} referenced, ${allowlistedCount} allowlisted (reasons inline), zero orphaned`,
);
console.log("  referenced via literal .maestro/<flow>.yaml paths in .github/workflows/*, apps/mobile/scripts/**, scripts/**");
