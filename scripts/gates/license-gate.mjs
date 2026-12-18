#!/usr/bin/env node
// License gate (LICENSE workstream): reads the two lockfiles (root workspaces and
// apps/mobile), resolves every package's SPDX license (from the lockfile, else from
// the installed package.json) and fails on copyleft that could force disclosure of our
// source, on unknown licenses, and on any weak-copyleft package that is not reviewed in
// scripts/gates/license-policy.json. `--write-notices` regenerates THIRD_PARTY_NOTICES.md.
// Usage: node scripts/gates/license-gate.mjs [--write-notices]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

// fileURLToPath — NOT `.pathname`: the pathname stays percent-encoded, so a
// repo dir with non-ASCII characters (e.g. Arabic) resolves to a path that
// does not exist (ENOENT on the policy read). Confirmed locally 2026-12-11.
const root = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const policy = JSON.parse(readFileSync(join(root, "scripts/gates/license-policy.json"), "utf8"));
const lockfiles = [
  { label: "web + backend (root workspaces)", dir: "." },
  { label: "mobile app", dir: "apps/mobile" },
];

const glob = (pat, name) => new RegExp("^" + pat.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$").test(name);
const isDenied = (id) => policy.deny.some((d) => id.toUpperCase().startsWith(d.toUpperCase()));
const isAllowed = (id) => policy.allow.includes(id);

// SPDX expression: evaluate OR (any) / AND (all) with parentheses.
function parse(expr) {
  const tokens = expr.replace(/\(/g, " ( ").replace(/\)/g, " ) ").split(/\s+/).filter(Boolean);
  let i = 0;
  const atom = () => {
    const t = tokens[i++];
    if (t === "(") { const v = or(); i++; return v; }
    return { id: t.replace(/\+$/, "") };
  };
  const and = () => { const parts = [atom()]; while (tokens[i] === "AND") { i++; parts.push(atom()); } return parts.length === 1 ? parts[0] : { and: parts }; };
  const or = () => { const parts = [and()]; while (tokens[i] === "OR") { i++; parts.push(and()); } return parts.length === 1 ? parts[0] : { or: parts }; };
  return or();
}
// returns {ok, ids, review}: review = a reviewed-only id (weak copyleft) was needed.
function evaluate(node, name) {
  if (node.id) {
    const id = node.id;
    if (isDenied(id)) return { ok: false, ids: [id], bad: id };
    if (isAllowed(id)) return { ok: true, ids: [id] };
    const rev = policy.reviewed[id];
    if (rev && rev.packages.some((p) => glob(p, name))) return { ok: true, ids: [id], reviewed: id };
    return { ok: false, ids: [id], bad: id };
  }
  if (node.or) {
    const rs = node.or.map((n) => evaluate(n, name));
    const good = rs.filter((r) => r.ok);
    if (good.length) return good.sort((a, b) => (a.reviewed ? 1 : 0) - (b.reviewed ? 1 : 0))[0];
    return { ok: false, ids: rs.flatMap((r) => r.ids), bad: rs.map((r) => r.bad).join("|") };
  }
  const rs = node.and.map((n) => evaluate(n, name));
  return { ok: rs.every((r) => r.ok), ids: rs.flatMap((r) => r.ids), reviewed: rs.find((r) => r.reviewed)?.reviewed, bad: rs.find((r) => !r.ok)?.bad };
}

const pkgs = new Map(); // key name@version -> {name, version, license, scopes:Set}
const problems = [];
for (const lf of lockfiles) {
  const lock = JSON.parse(readFileSync(join(root, lf.dir, "package-lock.json"), "utf8"));
  for (const [path, p] of Object.entries(lock.packages ?? {})) {
    if (!path || p.link) continue;
    const name = p.name ?? path.replace(/^.*node_modules\//, "");
    let lic = typeof p.license === "string" ? p.license : Array.isArray(p.licenses) ? p.licenses.map((l) => l.type).join(" OR ") : null;
    if (!lic) {
      const f = join(root, lf.dir, path, "package.json");
      if (existsSync(f)) {
        const j = JSON.parse(readFileSync(f, "utf8"));
        lic = typeof j.license === "string" ? j.license : j.license?.type ?? (j.licenses ? j.licenses.map((l) => l.type ?? l).join(" OR ") : null);
      }
    }
    if (!lic) {
      if (policy.unknown_reviewed[name]) lic = name.startsWith("@ulara/") || name === "frontend" || name === "backend" ? "UNLICENSED (own package)" : (policy.unknown_reviewed[name].license || "MIT (no field; reviewed)");
      else { problems.push(`${lf.dir}: ${name}@${p.version} has NO license metadata`); continue; }
    }
    const key = `${name}@${p.version}`;
    const e = pkgs.get(key) ?? { name, version: p.version, license: lic, scopes: new Set(), dev: true };
    e.scopes.add(lf.dir === "." ? "web" : "mobile");
    if (!p.dev) e.dev = false;
    pkgs.set(key, e);
    if (lic.startsWith("UNLICENSED (own")) continue;
    if (lic === "UNLICENSED" && (name.startsWith("@ulara/") || name === "frontend" || name === "backend")) { e.license = "UNLICENSED (own package)"; continue; }
    const r = evaluate(parse(lic), name);
    if (!r.ok) problems.push(`${lf.dir}: ${name}@${p.version} license "${lic}" is not allowed (${r.bad})`);
  }
}

const list = [...pkgs.values()].sort((a, b) => (a.name + a.version).localeCompare(b.name + b.version));
const byLic = new Map();
for (const e of list) {
  if (e.license.startsWith("UNLICENSED (own")) continue;
  (byLic.get(e.license) ?? byLic.set(e.license, []).get(e.license)).push(e);
}
const hash = createHash("sha256").update(list.map((e) => `${e.name}@${e.version}:${e.license}`).join("\n")).digest("hex").slice(0, 16);

if (process.argv.includes("--write-notices")) {
  const lines = [
    "# THIRD_PARTY_NOTICES",
    "",
    "Ulara itself is proprietary (see `LICENSE`). It is built from the open-source packages below, each used",
    "under its own license. Generated by `node scripts/gates/license-gate.mjs --write-notices` from",
    "`package-lock.json` and `apps/mobile/package-lock.json`; do not edit by hand.",
    "",
    `Inventory-hash: ${hash} (${list.length} package versions)`,
    "",
    "## Packages by license",
    "",
  ];
  for (const [lic, es] of [...byLic.entries()].sort((a, b) => b[1].length - a[1].length)) {
    lines.push(`### ${lic} (${es.length})`, "", es.map((e) => `${e.name}@${e.version}`).join(", "), "");
  }
  lines.push(
    "## Bundled assets with their own licenses",
    "",
    "- Fonts served from `frontend/public/fonts` and bundled in the mobile app: Baloo Bhaijaan 2, Readex Pro, Geist Mono (SIL Open Font License 1.1; the fonts are used unmodified, not sold on their own).",
    "- `frontend/public/pdfjs` (cmaps, standard fonts): PDF.js, Apache-2.0; the bundled Liberation fonts are SIL OFL 1.1.",
    "- Icons: Lucide (ISC). Dependency `caniuse-lite` data: CC-BY-4.0 (Alexis Deveria, Sergey Rubanov).",
    "- `frontend/public/sounds`, `frontend/public/media`, `frontend/public/lectures`: provenance to be confirmed by the owner (see docs/engineering/LICENSE-AUDIT.md); not covered by the lockfile gate.",
    "",
  );
  writeFileSync(join(root, "THIRD_PARTY_NOTICES.md"), lines.join("\n"));
  console.log(`license-gate: wrote THIRD_PARTY_NOTICES.md (${list.length} package versions, hash ${hash})`);
}

const notices = existsSync(join(root, "THIRD_PARTY_NOTICES.md")) ? readFileSync(join(root, "THIRD_PARTY_NOTICES.md"), "utf8") : "";
const stale = !notices.includes(`Inventory-hash: ${hash}`);
if (problems.length) {
  console.error(`license-gate: RED — ${problems.length} problem(s)\n${problems.join("\n")}`);
  process.exit(1);
}
const counts = [...byLic.entries()].map(([k, v]) => `${k}:${v.length}`).sort().join(" ");
console.log(`license-gate: GREEN — ${list.length} package versions, no copyleft that forces disclosure, no unknown license`);
console.log(`  ${counts}`);
if (stale) console.log("  note: THIRD_PARTY_NOTICES.md is older than the lockfiles; regenerate with --write-notices");
