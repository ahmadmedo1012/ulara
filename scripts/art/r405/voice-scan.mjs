#!/usr/bin/env node
/**
 * r405 voice-scan — agent 1's landing voice audit (ember-landing).
 *
 * The r405 voice law, made mechanical over MY scope (the `/` surface
 * + public chrome). Built on the r376 copy-lint extraction (quoted
 * literals + JSX text runs, comments stripped, real line numbers).
 *
 * Checks:
 *   1. BANNED phrases (Part 3 list) — must reach ZERO.
 *   2. REVIEW words (slogan-adjacent, allowed only when literal) —
 *      each hit is read by a human before it stays.
 *   3. EM-DASH «—» inside Arabic chunks — density ≤ 5% of chunks.
 *   4. Question-mark headings «؟» — FAQ user questions are exempt
 *      via `voice-scan: allow` on their data block.
 *   5. Exclamation marks in Arabic copy — zero.
 *   6. Arabic chunks > 140 chars — split or shorten.
 *
 *   node scripts/art/r405/voice-scan.mjs [--json]
 * Writes ~/ulara-evidence/r405/landing/voice.json (always).
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const json = process.argv.includes('--json');

/* agent 1's lane — the landing surface + public chrome strings */
const SCOPE = [
  'frontend/src/pages/LandingPage.tsx',
  'frontend/src/components/landing/world/WorldLanding.tsx',
  'frontend/src/components/landing/world/WorldPublicHeader.tsx',
  'frontend/src/components/landing/world/WorldPublicFooter.tsx',
  'frontend/src/components/landing/world/worldArt.tsx',
  'frontend/src/components/landing/world/sections/Hero.tsx',
  'frontend/src/components/landing/world/sections/ProductWindows.tsx',
  'frontend/src/components/landing/world/sections/Pillars.tsx',
  'frontend/src/components/landing/world/sections/Journey.tsx',
  'frontend/src/components/landing/world/sections/Institutions.tsx',
  'frontend/src/components/landing/world/sections/Principles.tsx',
  'frontend/src/components/landing/world/sections/Faq.tsx',
  'frontend/src/components/landing/world/preview/preview-data.ts',
];

const AR = '(?<![\\u0621-\\u065F])';
const AR_END = '(?![\\u0621-\\u065F])';

/* ── the law (r405 Part 3) ─────────────────────────────────────── */

const BANNED = [
  { term: 'في مكان واحد', why: 'filler — سمِّ الأشياء' },
  { term: 'بنقرة واحدة', why: 'لا وعود نقرة' },
  { term: 'بلمسة واحدة', why: 'لا وعود لمسة' },
  { term: 'ضغطة واحدة', why: 'لا وعود ضغطة' },
  { term: 'تجربة سلسة', why: 'صفة تسويقية فارغة' },
  { term: 'تجربة متكاملة', why: 'صفة تسويقية فارغة' },
  { term: `${AR}بسلاسة${AR_END}`, why: '«بسلاسة» تسويق' },
  { term: 'بكل سهولة', why: 'تسويق' },
  { term: 'بسهولة', why: 'تسويق' },
  { term: 'كل ما تحتاجه', why: 'وعد أعمى' },
  { term: 'كل ما تحتاج', why: 'وعد أعمى' },
  { term: `${AR}رحلتك${AR_END}`, why: 'لا «رحلة»' },
  { term: 'رحلة التعلّم', why: 'لا «رحلة»' },
  { term: 'رحلة تعليمية', why: 'لا «رحلة»' },
  { term: `${AR}متكاملة${AR_END}`, why: '«متكامل» محظور' },
  { term: `${AR}متكامل${AR_END}`, why: '«متكامل» محظور' },
  { term: `${AR}متكاملة${AR_END}`, why: '«متكامل» محظور' },
  { term: `${AR}شاملة${AR_END}`, why: '«شامل» filler' },
  { term: `${AR}شامل${AR_END}`, why: '«شامل» filler' },
  { term: `${AR}مبتكر${AR_END}`, why: 'لا «مبتكر»' },
  { term: `${AR}ثورة${AR_END}`, why: 'لا «ثورة»' },
  { term: `${AR}رائد${AR_END}`, why: 'لا «رائد»' },
  { term: 'الأفضل', why: 'تفضيل بلا مقياس' },
  { term: `${AR}ارتقِ${AR_END}`, why: 'فعل تسويقي' },
  { term: `${AR}اكتشف${AR_END}`, why: 'فعل تسويقي' },
  { term: `${AR}استكشف${AR_END}`, why: 'فعل تسويقي' },
  { term: `${AR}انطلق${AR_END}`, why: 'فعل تسويقي' },
  { term: 'نمكّنك', why: 'لا «تمكين»' },
  { term: 'يمكّنك', why: 'لا «تمكين»' },
  { term: 'نساعدك على', why: 'قل من يفعل ماذا' },
  { term: 'نساعدك في', why: 'قل من يفعل ماذا' },
  { term: 'ليس فقط', why: 'لا «ليس فقط… بل…»' },
];

/* literal uses need a human eye, not a ban */
const REVIEW = [
  { term: `${AR}ذكي${AR_END}`, why: 'مسموح فقط للمساعد الذكي الحرفي' },
  { term: `${AR}الذكية${AR_END}`, why: 'مسموح فقط للمساعد الذكي الحرفي' },
  { term: `${AR}سلس${AR_END}`, why: 'review — غالبًا تسويق' },
  { term: `${AR}سلسة${AR_END}`, why: 'review — غالبًا تسويق' },
  { term: `${AR}عالم${AR_END}`, why: 'review — غالبًا تسويق' },
  { term: `${AR}تجربة${AR_END}`, why: 'review — غالبًا قابلة للحذف' },
  { term: `${AR}رحلة${AR_END}`, why: 'review — لا «رحلة تعلّم»' },
];

/* ── collection (r376 copy-lint extraction, unchanged) ─────────── */

const stripComments = (src) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''))
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');

const chunksOf = (src) => {
  const out = [];
  const clean = stripComments(src);
  const lineAt = (at) => clean.slice(0, at).split('\n').length;
  for (const m of clean.matchAll(/(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g)) {
    if (m[2] && m[2].trim().length > 1) out.push({ text: m[2], kind: 'string', line: lineAt(m.index ?? 0) });
  }
  /* JSX text runs: the r376 single-line `>text<` pattern misses
     multi-line text nodes (the «متكاملة» lesson) — blank the quoted
     literals, then take every Arabic run that survives, across lines,
     stopping at tag/bracket boundaries. */
  const noStrings = clean.replace(/(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g, (m) => ' '.repeat(m.length));
  for (const m of noStrings.matchAll(/[\u0621-\u065F][^<>'"`{}]*[\u0621-\u065F][^<>'"`{}]*/g)) {
    const text = m[0].replace(/\s+/g, ' ').trim();
    if (text && text.length > 2) out.push({ text, kind: 'jsx', line: lineAt(m.index ?? 0) });
  }
  return out;
};

const isArabic = (t) => Array.from(t).some((c) => {
  const n = c.codePointAt(0) ?? 0;
  return n >= 0x0621 && n <= 0x065f;
});

/* ── scan ──────────────────────────────────────────────────────── */

const bannedHits = [];
const reviewHits = [];
const emDash = [];
const questions = [];
const bangs = [];
const long = [];
let chunkCount = 0;

for (const rel of SCOPE) {
  const file = resolve(repoRoot, rel);
  let src = '';
  try { src = readFileSync(file, 'utf8'); } catch { bannedHits.push({ file: rel, line: 0, word: 'missing-file', why: 'الملف غير موجود', text: '' }); continue; }
  const lines = src.split('\n');
  const allowLines = new Set();
  lines.forEach((l, i) => { if (l.includes('voice-scan: allow')) allowLines.add(i + 1); });

  for (const chunk of chunksOf(src)) {
    if (!isArabic(chunk.text)) continue;
    if (allowLines.has(chunk.line)) continue;
    chunkCount += 1;
    const hit = { file: rel, line: chunk.line, text: chunk.text.slice(0, 120) };

    for (const b of BANNED) {
      if (new RegExp(b.term).test(chunk.text)) bannedHits.push({ ...hit, word: b.term, why: b.why });
    }
    for (const r of REVIEW) {
      if (new RegExp(r.term).test(chunk.text)) reviewHits.push({ ...hit, word: r.term, why: r.why });
    }
    if (chunk.text.includes('—')) emDash.push(hit);
    if (/[؟?]\s*$/.test(chunk.text)) questions.push(hit);
    if (/[!！]/.test(chunk.text)) bangs.push(hit);
    if (chunk.text.length > 140) long.push({ ...hit, len: chunk.text.length });
  }
}

const density = chunkCount ? (emDash.length / chunkCount) * 100 : 0;
/* the same phrase may fire from two regex twins (متكامل/متكاملة) —
   one report row per file+line+word */
const uniqHits = (list) => {
  const seen = new Set();
  return list.filter((h) => {
    const key = `${h.file}:${h.line}:${h.why}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
const bannedU = uniqHits(bannedHits);
const reviewU = uniqHits(reviewHits);
const report = {
  generatedAt: new Date().toISOString(),
  scope: SCOPE.length,
  chunks: chunkCount,
  banned: bannedU.length,
  bannedHits: bannedU,
  review: reviewU.length,
  reviewHits: reviewU,
  emDash: { count: emDash.length, densityPct: Number(density.toFixed(2)), targetMax: 5, hits: emDash },
  questionHeadings: questions,
  exclamations: bangs,
  overlong: long,
};

const outDir = resolve(homedir(), 'ulara-evidence/r405/landing');
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'voice.json'), JSON.stringify(report, null, 2));

if (json) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`voice-scan — ${SCOPE.length} files · ${chunkCount} Arabic chunks`);
  console.log(`  banned      : ${bannedU.length}${bannedU.length ? '  ✗' : '  ✓'}`);
  for (const b of bannedU) console.log(`    ${b.file.replace('frontend/src/components/landing/world/', '')}:${b.line}  ${b.word} — «${b.text}»`);
  console.log(`  review     : ${reviewU.length}`);
  for (const r of reviewU) console.log(`    ${r.file.replace('frontend/src/components/landing/world/', '')}:${r.line}  ${r.word} — «${r.text}»`);
  console.log(`  em-dash    : ${emDash.length} (${density.toFixed(1)}% of chunks, target ≤ 5%)${density <= 5 ? '  ✓' : '  ✗'}`);
  for (const e of emDash.slice(0, 12)) console.log(`    ${e.file.replace('frontend/src/components/landing/world/', '')}:${e.line} — «${e.text}»`);
  console.log(`  questions  : ${questions.length}`);
  for (const q of questions) console.log(`    ${q.file.replace('frontend/src/components/landing/world/', '')}:${q.line} — «${q.text}»`);
  console.log(`  exclamations: ${bangs.length}`);
  for (const b of bangs) console.log(`    ${b.file.replace('frontend/src/components/landing/world/', '')}:${b.line} — «${b.text}»`);
  console.log(`  overlong   : ${long.length}`);
  for (const l of long) console.log(`    ${l.file.replace('frontend/src/components/landing/world/', '')}:${l.line} (${l.len}) — «${l.text}»`);
  console.log(`→ ${outDir}/voice.json`);
}
process.exitCode = bannedU.length > 0 || density > 5 || bangs.length > 0 ? 1 : 0;
