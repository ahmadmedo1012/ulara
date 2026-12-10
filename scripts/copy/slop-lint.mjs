#!/usr/bin/env node
/* slop-lint — the copy-hygiene gate (r412).
 *
 * The UI copy is currently clean (the r168b truthfulness rounds and the
 * honest-copy pins killed the filler); this gate keeps it that way. It
 * scans the frontend's source for AI-slop clichés (Arabic + English)
 * and mechanical punctuation pathologies in Arabic UI strings, and
 * fails on any finding. A line may opt out with the documented inline
 * waiver:  // slop-gate: allow — reason
 *
 * Scope: frontend/src/**\/*.{ts,tsx} — comments are stripped before
 * matching so code prose never trips the gate. Zero dependencies.
 *
 * Run: node scripts/copy/slop-lint.mjs
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();

/** The canon of banned clichés — each entry: [pattern, why]. */
const SLOP = [
  // ── Arabic filler (the translated-marketing register) ──
  [/أطلق\s+العنان/g, 'cliché opener (أطلق العنان)'],
  [/ارتقِ?\s*ب(ـ|ال)/g, 'cliché uplift (ارتقِ بـ)'],
  [/استكشف\s+عالم/g, 'cliché explorer (استكشف عالم)'],
  [/لا\s+مثيل\s+(له|لها|لها)/g, 'superlative filler (لا مثيل له)'],
  [/بكل\s+سهولة/g, 'empty ease claim (بكل سهولة)'],
  [/نحن\s+متحمسون/g, 'corporate excitement (نحن متحمسون)'],
  [/إنها\s+ليست\s+مجرد/g, 'the «not just X» trope (إنها ليست مجرد)'],
  [/تجربة\s+استثنائية/g, 'padded experience claim (تجربة استثنائية)'],
  [/بعناية\s+فائقة/g, 'padded craft claim (بعناية فائقة)'],
  [/العالم\s+الرقمي/g, 'vague digital-world filler (العالم الرقمي)'],
  [/بين\s+يديك/g, 'translated-English trope (بين يديك)'],
  [/القوة\s+بين\s+يديك/g, 'power-fantasy filler (القوة بين يديك)'],
  [/بمستوى\s+عالمي/g, 'world-class filler (بمستوى عالمي)'],
  [/الثورة\s+في|نحدث\s+ثورة/g, 'revolution trope'],
  [/استوديو\s+إبداعي|وجهتك\s+الأولى|خيارك\s+الأفضل/g, 'marketing superlative'],
  // ── English slop (leaks into UI strings) ──
  [/\bseamless(ly)?\b/gi, 'English slop (seamless)'],
  [/\bdelve\s+into\b/gi, 'English slop (delve into)'],
  [/\belevate\s+(your|the)\b/gi, 'English slop (elevate your/the)'],
  [/\bunlock\s+(the|your)\b/gi, 'English slop (unlock)'],
  [/\beffortless(ly)?\b/gi, 'English slop (effortless)'],
  [/\bgame-?changer\b/gi, 'English slop (game-changer)'],
  [/\bnext-?level\b/gi, 'English slop (next-level)'],
  [/\bworld-?class\b/gi, 'English slop (world-class)'],
  [/\bbest-?in-?class\b/gi, 'English slop (best-in-class)'],
  [/\brevolutioniz(e|ing)\b/gi, 'English slop (revolutionize)'],
  [/ليست\s+مجرد\s+.{2,20}،\s*بل/g, 'the «not just X, but Y» trope'],
];

/** Mechanical pathologies in Arabic-bearing lines. */
const MECHANICAL = [
  [/!!+/, 'double exclamation in Arabic line'],
  [/!!/u, 'double exclamation in Arabic line'],
  [/؟\s*؟/, 'double question mark in Arabic line'],
  [/[\u0600-\u06FF]\s*,\s*[\u0600-\u06FF]/u, 'latin comma between Arabic words (use ،)'],
  [/\.\.\.\s*!/u, 'mixed trailing punctuation (…!)'],
];

const hasArabic = (s) => /[\u0600-\u06FF]/.test(s);

/** Strip // and /* *\/ comments (string-unsafe but adequate: matched
 * patterns inside real string literals are exactly what we hunt). */
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, '');
}

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (/\.(tsx?|jsx?)$/.test(e.name)) yield p;
  }
}

const findings = [];
let files = 0;
for (const file of walk(join(ROOT, 'frontend', 'src'))) {
  files += 1;
  const rel = relative(ROOT, file);
  const raw = readFileSync(file, 'utf8');
  const stripped = stripComments(raw).split('\n');
  const rawLines = raw.split('\n');
  stripped.forEach((line, i) => {
    // the waiver lives in a comment — check the RAW line, not the stripped one
    if (/slop-gate:\s*allow/.test(rawLines[i] || '')) return;
    const hits = [];
    for (const [re, why] of SLOP) {
      re.lastIndex = 0;
      if (re.test(line)) hits.push(why);
    }
    if (hasArabic(line)) {
      for (const [re, why] of MECHANICAL) if (re.test(line)) hits.push(why);
    }
    if (hits.length) findings.push(`${rel}:${i + 1}  ${[...new Set(hits)].join(' · ')}\n    ${line.trim().slice(0, 100)}`);
  });
}

if (findings.length) {
  console.error(`FAIL: ${findings.length} slop finding(s) across ${files} files:\n${findings.join('\n')}`);
  console.error('\nFix the copy (write it plain, Arabic-first) or add a documented inline waiver: // slop-gate: allow — reason');
  process.exit(1);
}
console.log(`OK: صفر آفات — the copy hygiene holds across ${files} files (r412 slop gate).`);
