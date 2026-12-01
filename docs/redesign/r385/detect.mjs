#!/usr/bin/env node
/**
 * detect.mjs — r385 detector (extends sweep.ts, never weakens it).
 *
 * Orchestrates the proven P4 sweep (scripts/audit/p4/sweep.ts, --full/--slice,
 * all routes derived from frontend/src/lib/routes.ts + App.tsx mounts ×
 * viewports × light/dark × role lanes, fixtures mock-transport seedSession +
 * installMockApi) and layers the r385 consistency census + Open Design
 * craft lint on top. Writes a JSON report + a ranked list by class and
 * route. Shardable: --lane PUBLIC|STUDENT|TEACHER|ADMIN|QUALITY|OWNER.
 *
 * Viewports (r385 matrix): 280,320,360,390,430,540,600,768,834,1024,1180,
 * 1280,1440,1680,1920,2560 (landscape/reflow via sweep probes + manual cells).
 *
 * Usage (repo root):
 *   node docs/redesign/r385/detect.mjs --slice
 *   node docs/redesign/r385/detect.mjs --full --lane ADMIN
 *   node docs/redesign/r385/detect.mjs --list        (plan, no server)
 * Exit: 0 no P0/P1 · 1 P0/P1 present · 2 infra (server down, etc.)
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SWEEP = resolve(ROOT, "scripts/audit/p4/sweep.ts");
const OUT_DIR = resolve(ROOT, "docs/redesign/r385/evidence");
const BASE = process.env.ULARA_E2E_BASE_URL || "http://localhost:4173";

const WIDTHS_FULL = [280, 320, 360, 390, 430, 540, 600, 768, 834, 1024, 1180, 1280, 1440, 1680, 1920, 2560];
const LANES = ["PUBLIC", "STUDENT", "TEACHER", "ADMIN", "QUALITY", "OWNER"];

/** Source-level craft lint (Open Design §6b checkable rules + repo gates). */
function sourceLint() {
  const findings = [];
  const src = resolve(ROOT, "frontend/src");
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(css|tsx?|jsx?)$/.test(e.name)) {
        const s = readFileSync(p, "utf8");
        const rel = p.slice(ROOT.length + 1);
        // Arabic runs must never carry letter-spacing (breaks joining).
        if (/letter-spacing/.test(s) && /[\u0600-\u06FF]/.test(s)) {
          for (const [i, line] of s.split("\n").entries())
            if (/letter-spacing/.test(line) && /[\u0600-\u06FF]/.test(line))
              findings.push({ class: "rtl/letter-spacing-arabic", severity: "P0", file: `${rel}:${i + 1}`, snippet: line.trim().slice(0, 120) });
        }
        // transition: all — unbounded, blocks.
        if (/transition\s*:\s*all\b/.test(s)) {
          for (const [i, line] of s.split("\n").entries())
            if (/transition\s*:\s*all\b/.test(line))
              findings.push({ class: "motion/transition-all", severity: "P1", file: `${rel}:${i + 1}`, snippet: line.trim().slice(0, 120) });
        }
        // Physical left/right in CSS + tsx class/style props (mechanical lint).
        if (p.endsWith(".css")) {
          for (const [i, line] of s.split("\n").entries()) {
            if (/\b(margin|padding|border|left|right|inset)-(left|right)\b|\btext-align\s*:\s*(left|right)\b/.test(line)) {
              if (/chart|axis|clock|status-bar/.test(line)) continue;
              findings.push({ class: "rtl/physical-left-right", severity: "P2", file: `${rel}:${i + 1}`, snippet: line.trim().slice(0, 120) });
            }
            if (/\btransform\s*:[^;]*scale\(\s*0\s*\)/.test(line)) {
              findings.push({ class: "motion/scale-zero", severity: "P1", file: `${rel}:${i + 1}`, snippet: line.trim().slice(0, 120) });
            }
          }
        }
        // italics on Arabic runs.
        for (const [i, line] of s.split("\n").entries()) {
          if (/<(i|em|em)\b/.test(line) && /[\u0600-\u06FF]/.test(line))
            findings.push({ class: "rtl/italics-arabic", severity: "P2", file: `${rel}:${i + 1}`, snippet: line.trim().slice(0, 120) });
        }
        // Bare <bdi> around phone/IBAN/card without dir="ltr".
        for (const m of s.matchAll(/<bdi(?![^>]*dir=)[^>]*>/g)) {
          const line = s.slice(0, m.index).split("\n").length;
          findings.push({ class: "bidi/bare-bdi", severity: "P2", file: `${rel}:${line}`, snippet: "<bdi> without dir (phone/IBAN/card need dir=\"ltr\")" });
        }
        // overflow:hidden/display:none as a cover-up (round safety b).
        if (p.endsWith(".css")) {
          for (const [i, line] of s.split("\n").entries()) {
            if (/overflow\s*:\s*hidden/.test(line) && /[a-z-aktif]/i.test(line)) {
              // informational only — sweep decides real clipping
            }
          }
        }
      }
    }
  };
  walk(src);
  return findings;
}

function main() {
  const argv = process.argv.slice(2);
  const mode = argv.includes("--full") ? "--full" : "--slice";
  const laneIdx = argv.indexOf("--lane");
  const lane = laneIdx >= 0 ? argv[laneIdx + 1] : null;
  if (lane && !LANES.includes(lane)) {
    console.error(`unknown lane ${lane} — one of ${LANES.join("/")}`);
    process.exit(2);
  }
  mkdirSync(OUT_DIR, { recursive: true });

  // 1) Proven sweep (single source; detect never reimplements it).
  const sweepArgs = ["scripts/audit/p4/sweep.ts", mode, "--report", OUT_DIR];
  if (mode === "--full") sweepArgs.push("--widths", WIDTHS_FULL.join(","));
  if (lane) sweepArgs.push("--lane", lane);
  if (argv.includes("--list")) sweepArgs.push("--list");
  if (argv.includes("--only")) {
    const i = argv.indexOf("--only");
    sweepArgs.push("--only", argv[i + 1]);
  }
  console.log(`[DETECT] ${process.execPath} ${sweepArgs.join(" ")} (BASE=${BASE})`);
  const r = spawnSync("npx", ["tsx", ...sweepArgs], { cwd: ROOT, stdio: "inherit", env: { ...process.env, ULARA_E2E_BASE_URL: BASE } });
  const sweepExit = r.status ?? 2;
  if (argv.includes("--list") || sweepExit === 2) process.exit(sweepExit);

  // 2) Aggregate sweep catalogues.
  const defects = [];
  for (const f of readdirSync(OUT_DIR)) {
    if (f.startsWith("defects-") && f.endsWith(".json")) {
      try {
        const j = JSON.parse(readFileSync(join(OUT_DIR, f), "utf8"));
        const list = Array.isArray(j) ? j : (j.defects || j.cells || []);
        for (const d of list) defects.push({ ...d, _source: f });
      } catch { /* route-derivation etc. — ignore non-defect files */ }
    }
  }
  const lint = sourceLint();
  const all = [...defects, ...lint].sort((a, b) => (a.severity || "P2").localeCompare(b.severity || "P2"));
  const byClass = {};
  for (const d of all) {
    const c = d.class || d.kind || "uncategorised";
    byClass[c] = (byClass[c] || 0) + 1;
  }
  const p0 = all.filter((d) => d.severity === "P0").length;
  const p1 = all.filter((d) => d.severity === "P1").length;

  // 3) Ranked list by class + route.
  const ranked = Object.entries(byClass).sort((a, b) => b[1] - a[1]).map(([c, n]) => `- ${c}: ${n}`);
  const report = { generated: new Date().toISOString(), base: BASE, mode, lane: lane || "all", sweepExit, counts: { total: all.length, P0: p0, P1: p1, P2: all.filter((d) => d.severity === "P2").length }, byClass, defects: all.slice(0, 500) };
  writeFileSync(join(OUT_DIR, "detect-report.json"), JSON.stringify(report, null, 2));
  writeFileSync(join(OUT_DIR, "detect-report.md"),
    `# r385 detect — ${mode}${lane ? " " + lane : ""} ${new Date().toISOString()}\n\nP0 ${p0} · P1 ${p1} · total ${all.length}\n\n## By class\n${ranked.join("\n")}\n\n## Top findings\n` +
    all.slice(0, 80).map((d) => `- ${d.severity || "?"} ${d.class || d.kind || "?"} ${d.route || ""} ${d.file || ""} ${d.detail || d.snippet || ""}`.trim()).join("\n") + "\n");
  console.log(`[DETECT] total=${all.length} P0=${p0} P1=${p1} → ${join(OUT_DIR, "detect-report.md")}`);
  process.exit(sweepExit === 1 || p0 + p1 > 0 ? (sweepExit === 2 ? 2 : 1) : 0);
}

main();
