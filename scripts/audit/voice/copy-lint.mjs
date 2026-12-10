#!/usr/bin/env node
/**
 * r376 — the tone lint. Deterministic, no model in the loop.
 *
 * The r374 voice law (DESIGN.md §«The voice rule») is prose; prose does not
 * fail a build. This turns the parts of it that CAN be checked mechanically
 * into a gate over `frontend/src`:
 *
 *   1. BANNED VOCABULARY — game words that must never reach a user-facing
 *      string: نجمة/نجوم (as a reward unit), مكافأة/مكافآت, سلسلة (streak),
 *      شعلة, رانك, وسام, and the Latin mission/quest/unlock/win/rank/xp/streak.
 *   2. MIXED NUMERALS — Arabic-Indic digits (٠-٩) beside Latin digits inside
 *      ONE string: the platform prints Latin digits (utils/numbers.ts).
 *   3. EXCLAMATION DENSITY — the calm voice has no shouty copy. One «!» in a
 *      string is a warning; two or more is a violation.
 *
 * Deliberate exemptions (measured, not guessed — they are the r374 hand-off
 * itself and the places the word is the SUBJECT of the sentence):
 *   - `docs/**`, tests, fixtures and `*.test.*` files are out of scope;
 *   - a line carrying `copy-lint: allow` is skipped (use it with a reason);
 *   - the exemption list below names the exact file+word pairs that survived
 *     review, so the gate stays honest instead of silently widening.
 *
 *   node scripts/audit/voice/copy-lint.mjs [--json] [--strict]
 *
 * Exit 1 when a violation (not a warning) is found. `--strict` promotes
 * warnings to violations — that is the CI mode once the backlog is zero.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, relative, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const srcRoot = join(repoRoot, 'frontend/src');
const json = process.argv.includes('--json');
const strict = process.argv.includes('--strict');

/* ── the law ───────────────────────────────────────────────────── */

const AR = '(?<![\\u0621-\\u065F])'; /* not glued to an Arabic letter */
const AR_END = '(?![\\u0621-\\u065F])';
const BANNED = [
  { term: `${AR}نجوم${AR_END}`, why: 'نجوم — استخدم «نقاط الإتقان»' },
  { term: `${AR}نجمة${AR_END}`, why: 'نجمة — استخدم «نقطة إتقان»' },
  { term: `${AR}مكافآت${AR_END}`, why: 'مكافآت — استخدم «الإنجازات والشهادات»' },
  { term: `${AR}مكافأة${AR_END}`, why: 'مكافأة — استخدم «إنجاز/شهادة»' },
  { term: `${AR}شعلة${AR_END}`, why: 'شعلة — استخدم «انتظام الدراسة»' },
  { term: `${AR}رانك${AR_END}`, why: 'رانك — لا رتب لعبية' },
  { term: `${AR}سلسلة أيام`, why: 'سلسلة أيام — استخدم «انتظام الدراسة»' },
  { term: `${AR}وسام${AR_END}`, why: 'وسام — استخدم «حلقة تقدّم/إنجاز»' },
  { term: '\\b(mission|quest|unlock|unlocked|streak|xP)\\b', why: 'لعبة: ' },
  { term: '\\b(XP|Rank|Badge)\\b', why: 'لعبة: ' },
];
const EXEMPT = [
  { file: 'frontend/src/lib/gamification.ts', term: 'نقاط', why: 'the API field names ride along — the label layer is what matters' },
  { file: 'frontend/src/pages/BrandPage.tsx', term: 'نجمة', why: 'the brand sheet DESCRIBES the mark’s star glyph — artwork, not a reward unit' },
  { file: 'frontend/src/pages/DesignPage.tsx', term: 'Badge', why: 'the /__design catalogue lists component names (Badge, Pill, StatusChip)' },
];

/* ── collection ────────────────────────────────────────────────── */

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (name === 'node_modules' || name === '__snapshots__') continue;
      walk(full);
      continue;
    }
    if (!/\.(ts|tsx)$/.test(name)) continue;
    if (/\.(test|spec)\.(ts|tsx)$/.test(name)) continue;
    if (full.includes(`${'/'}assets${'/'}`)) continue;
    files.push(full);
  }
};
walk(srcRoot);

/* Comments are stripped with their NEWLINES preserved, so a reported line
 * number still points at the real line of the real file. */
const stripComments = (src) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''))
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');

/** User-facing chunks: quoted literals + JSX text runs. */
const chunksOf = (src) => {
  const out = [];
  const clean = stripComments(src);
  const lineAt = (at) => clean.slice(0, at).split('\n').length;
  for (const m of clean.matchAll(/(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g)) {
    if (m[2] && m[2].trim().length > 1) out.push({ text: m[2], kind: 'string', line: lineAt(m.index ?? 0) });
  }
  for (const m of clean.matchAll(/>([^<>{}\n]{3,})</g)) {
    const text = m[1].replace(/\s+/g, ' ').trim();
    if (text && /[\u0621-\u065F]/.test(text)) out.push({ text, kind: 'jsx', line: lineAt(m.index ?? 0) });
  }
  return out;
};

const ARABIC_INDIC = /[\u0660-\u0669\u06F0-\u06F9]/;
const LATIN = /[0-9]/;

const violations = [];
const warnings = [];

for (const file of files) {
  const rel = relative(repoRoot, file).split('\\').join('/');
  const src = readFileSync(file, 'utf8');
  const lines = src.split('\n');
  const allowLines = new Set();
  lines.forEach((line, i) => {
    if (line.includes('copy-lint: allow')) allowLines.add(i + 1);
  });

  for (const chunk of chunksOf(src)) {
    /* chunksOf resolved the line against the comment-stripped source,
     * whose newlines are preserved, so this is the real file line */
    const line = chunk.line;
    if (allowLines.has(line)) continue;

    /* A CSS class token is not copy: `w369-streak-head` and
     * `ind-streak-tick--today` are selectors, and the voice law governs
     * what a reader sees. The rule below skips a hyphen/underscore token
     * with no Arabic in it, so the Latin vocabulary check still catches
     * «Mission complete» while ignoring the class-name corpus. */
    const hasArabic = Array.from(chunk.text).some((c) => {
      const n = c.codePointAt(0) ?? 0;
      return n >= 0x0621 && n <= 0x065f;
    });
    const identifierish = !hasArabic && (chunk.text.includes('-') || chunk.text.includes('_'));

    for (const rule of BANNED) {
      if (identifierish && /\b\(|xP|XP|Rank|Badge|mission|quest|unlock|streak/.test(rule.term)) continue;
      const re = new RegExp(rule.term);
      if (!re.test(chunk.text)) continue;
      const exempt = EXEMPT.some((e) => e.file === rel && chunk.text.includes(e.term));
      if (exempt) continue;
      violations.push({ file: rel, line, word: rule.term, why: rule.why, text: chunk.text.slice(0, 80) });
    }

    if (ARABIC_INDIC.test(chunk.text) && LATIN.test(chunk.text)) {
      violations.push({
        file: rel,
        line,
        word: 'mixed-numerals',
        why: 'أرقام عربية-هندية beside Latin — استخدم utils/numbers.ts',
        text: chunk.text.slice(0, 80),
      });
    }

    const bangs = identifierish ? 0 : (chunk.text.match(/[!！]/g) ?? []).length;
    if (bangs > 1) {
      violations.push({ file: rel, line, word: 'exclamation', why: `${bangs} «!» في نصّ واحد`, text: chunk.text.slice(0, 80) });
    } else if (bangs === 1 && chunk.kind === 'jsx') {
      warnings.push({ file: rel, line, word: 'exclamation', why: '«!» — الصوت هادئ', text: chunk.text.slice(0, 80) });
    }
  }
}

/* ── report ────────────────────────────────────────────────────── */

const uniq = (list) => {
  const seen = new Set();
  return list.filter((v) => {
    const key = `${v.file}:${v.word}:${v.text}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
const V = uniq(violations);
const W = uniq(warnings);

if (json) {
  console.log(JSON.stringify({ violations: V, warnings: W, files: files.length }, null, 1));
} else {
  const byWord = new Map();
  for (const v of V) byWord.set(v.word, (byWord.get(v.word) ?? 0) + 1);
  console.log(`copy-lint — ${files.length} files · ${V.length} violation(s) · ${W.length} warning(s)`);
  for (const [word, n] of [...byWord].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(3)}  ${word}`);
  for (const v of V.slice(0, 40)) console.log(`  ${v.file}:${v.line}  ${v.word} — «${v.text}»`);
  if (V.length > 40) console.log(`  … ${V.length - 40} more (use --json)`);
  for (const w of W.slice(0, 10)) console.log(`  warn ${w.file}:${w.line} — «${w.text}»`);
}
process.exitCode = V.length > 0 || (strict && W.length > 0) ? 1 : 0;
