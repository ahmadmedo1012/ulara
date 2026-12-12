#!/usr/bin/env node
// Doc-links gate: every relative markdown link in AGENTS.md and docs/engineering/*.md,
// and every backticked repo path in AGENTS.md, must resolve to a real file or directory.
// Zero broken is the target; the gate never has a baseline.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const files = ["AGENTS.md", ...readdirSync(join(root, "docs/engineering")).filter((f) => f.endsWith(".md")).map((f) => `docs/engineering/${f}`)];
const roots = ["frontend/", "backend/", "apps/", "scripts/", "shared/", "docs/", ".github/", ".agents/"];
const skip = /[*<>{}$]|NN|rNNN|\bX\b|x\.css|X\.tsx|<|\[|…/;
const bad = [];

for (const f of files) {
  const text = readFileSync(join(root, f), "utf8");
  const base = dirname(join(root, f));
  for (const m of text.matchAll(/\[[^\]]*\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
    const t = m[1];
    if (/^[a-z]+:/i.test(t) || t.startsWith("#")) continue;
    if (!existsSync(join(base, t))) bad.push(`${f}: link ${t}`);
  }
  if (f !== "AGENTS.md") continue;
  for (const m of text.matchAll(/`([^`\s]+)`/g)) {
    const t = m[1].replace(/[.,;:]+$/, "");
    if (!roots.some((r) => t.startsWith(r)) || skip.test(t)) continue;
    const p = t.replace(/\/+$/, "");
    if (!existsSync(join(root, p))) bad.push(`${f}: path ${t}`);
  }
}
if (bad.length) {
  console.error(`doc-links: RED — ${bad.length} broken\n${bad.join("\n")}`);
  process.exit(1);
}
console.log(`doc-links: GREEN — ${files.length} files, zero broken relative links or repo paths`);
