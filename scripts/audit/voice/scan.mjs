#!/usr/bin/env node
// scripts/audit/voice/scan.mjs — the ONE voice scanner (union of the four
// r405 lane copies; rules live in ./rules.mjs).
//
// Usage:
//   node scripts/audit/voice/scan.mjs                 # all four scopes
//   node scripts/audit/voice/scan.mjs --scope student # one scope
//   node scripts/audit/voice/scan.mjs --json          # machine JSON to stdout
//   node scripts/audit/voice/scan.mjs --ratchet       # fail if any area is
//                                                     # above its committed
//                                                     # floor (only-down)
//
// Static scan of VISIBLE Arabic copy in .ts/.tsx sources: comments are
// stripped first (// and /* */), then template/quote runs of ≥2 Arabic
// chars are scored against the law (rules.mjs).
//
// Evidence: ~/ulara-evidence/<wave>/voice/<scope>.json
// Exit codes: 0 pass · 1 violations · 2 usage.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import {
  BANNED, REVIEW, AI_OK, GLOSSARY,
  EM_DASH_BUDGET_PCT, MAX_CHUNK, QUESTION_MAX,
  SCOPES, ALL,
} from './rules.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const FE = path.resolve(here, '../../../frontend/src');
const argv = process.argv.slice(2);
const scopeArg = argv.find((a) => a.startsWith('--scope='))?.slice(8) ?? 'all';
const asJson = argv.includes('--json');
const ratchet = argv.includes('--ratchet');
const wave = process.env.ULARA_WAVE ?? 'r411';
const EV = path.join(os.homedir(), 'ulara-evidence', wave, 'voice');

const scopes = scopeArg === 'all' ? ALL : [scopeArg];

const GLOSSARY_FLIP = Object.entries(GLOSSARY).flatMap(([canon, banned]) =>
  banned.map((b) => ({ canon, banned: b })));

async function walk(p) {
  const out = [];
  let entries;
  try { entries = await import('node:fs').then(fs => fs.readdirSync(p, { withFileTypes: true })); }
  catch { return out; }
  for (const e of entries) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const fp = path.join(p, e.name);
    if (e.isDirectory()) out.push(...await walk(fp));
    else if (/\.(tsx?|mjs)$/.test(e.name)) out.push(fp);
  }
  return out;
}

function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
}

function extractStrings(src) {
  const noComments = stripComments(src);
  const out = [];
  const re = /(['"`])((?:\\.|(?!\1)[^\\])*)\1/gs;
  let m;
  while ((m = re.exec(noComments))) {
    const t = m[2];
    if (t && /[\u0600-\u06FF]/.test(t) && t.trim().length >= 2) out.push(t.trim());
  }
  return out;
}

const areaTotals = {};

for (const scope of scopes) {
  const dirs = SCOPES[scope] ?? [];
  const files = [];
  for (const d of dirs) {
    const abs = path.join(FE, d);
    files.push(...(await walk(abs)).filter(f => path.relative(FE, f).startsWith(d.replace(/\.tsx?$/, '') === d ? d : d)));
  }
  // dedupe + keep only files under the scope's dirs
  const seen = new Set();
  const uniq = files.filter(f => { const r = path.relative(FE, f); if (seen.has(r)) return false; seen.add(r); return true; });

  const totals = { strings: 0, withDash: 0, banned: [], review: [], questions: [], exclam: [], long: [], glossary: [] };
  const perFile = [];
  for (const f of uniq) {
    const rel = path.relative(FE, f);
    const src = await readFile(f, 'utf8');
    const strings = extractStrings(src).flatMap((t) => t.split('\n')).map((t) => t.trim()).filter((t) => t.length >= 2 && /[\u0600-\u06FF]/.test(t));
    if (!strings.length) continue;
    const per = { file: rel, strings: 0, banned: [], dash: [], questions: [], exclam: [], long: [], review: [], glossary: [] };
    for (const t of strings) {
      /* copy only: majority-Arabic, no JSX/code tokens — a backtick template
         full of JSX/TS code is not visible copy (the r405 merge lesson). */
      const arabic = (t.match(/[\u0600-\u06FF]/g) ?? []).length;
      const looksCode = /\b(function|return|=>|<\w|\${|className|onClick|\bimport\b|\bexport\b)/.test(t);
      if (arabic < t.length * 0.4 || looksCode) continue;
      per.strings++; totals.strings++;
      for (const b of BANNED) if (t.includes(b)) { per.banned.push({ term: b, str: t.slice(0, 90) }); totals.banned.push({ file: rel, term: b, str: t.slice(0, 90) }); }
      for (const r of REVIEW) {
        if (t.includes(r) && !AI_OK.test(t)) { per.review.push({ term: r, str: t.slice(0, 90) }); totals.review.push({ file: rel, term: r, str: t.slice(0, 90) }); }
      }
      /* training lessons (الدرس) are their own concept — not course
         lectures; the glossary flip skips the training surface. */
      const trainingFile = /TrainingPages|training/.test(rel);
      for (const g of GLOSSARY_FLIP) if (!trainingFile && t.includes(g.banned)) { per.glossary.push({ use: g.banned, want: g.canon, str: t.slice(0, 70) }); totals.glossary.push({ file: rel, use: g.banned, want: g.canon, str: t.slice(0, 70) }); }
      if (t.includes('—')) { per.dash.push(t.slice(0, 60)); totals.withDash++; }
      if (/؟\s*$/.test(t) && t.length < QUESTION_MAX) {
        const faqFile = /Faq\.tsx|r369\/index/.test(rel);
        const isFaqSeat = faqFile || /faq|question|accordion|details/i.test(src.slice(Math.max(0, src.indexOf(t) - 200), src.indexOf(t) + 200));
        if (isFaqSeat) { per.review.push({ term: 'faq-question', str: t.slice(0, 90) }); totals.review.push({ file: rel, term: 'faq-question', str: t.slice(0, 90) }); }
        else { per.questions.push(t.slice(0, 90)); totals.questions.push({ file: rel, str: t.slice(0, 90) }); }
      }
      /* the ! law measures visible copy — JS assertions/operators inside
         ${...} are code, not prose. */
      const visibleForBang = t.replace(/\$\{[^}]*\}/g, '');
      if (visibleForBang.includes('!')) { per.exclam.push(visibleForBang.slice(0, 60)); totals.exclam.push({ file: rel, str: visibleForBang.slice(0, 60) }); }
      /* the 140 law measures what the READER sees — interpolations render
         short numbers; strip ${...} before judging the chunk. */
      const visible = t.replace(/\$\{[^}]*\}/g, '').trim();
      if (visible.length > MAX_CHUNK) { per.long.push({ len: visible.length, str: visible.slice(0, 90) }); totals.long.push({ file: rel, len: visible.length, str: visible.slice(0, 90) }); }
    }
    if (per.banned.length || per.dash.length || per.questions.length || per.exclam.length || per.long.length || per.review.length || per.glossary.length) perFile.push(per);
  }
  const dashPct = totals.strings ? (100 * totals.withDash / totals.strings) : 0;
  const summary = {
    scope, files: uniq.length, strings: totals.strings,
    emDash: { count: totals.withDash, pct: +dashPct.toFixed(2), budget: EM_DASH_BUDGET_PCT },
    over140: totals.long.length,
    questionHeadings: totals.questions.length,
    exclamations: totals.exclam.length,
    bannedCount: totals.banned.length,
    reviewCount: totals.review.length,
    glossaryDrift: totals.glossary.length,
  };
  areaTotals[scope] = summary;
  await mkdir(EV, { recursive: true });
  await writeFile(path.join(EV, `${scope}.json`), JSON.stringify({ summary, findings: { banned: totals.banned, review: totals.review, questions: totals.questions, exclam: totals.exclam, long: totals.long, glossary: totals.glossary }, perFile }, null, 2));
  if (!asJson) {
    console.log(`── voice[${scope}] files:${uniq.length} strings:${totals.strings}`);
    console.log(`   em-dash ${totals.withDash}/${totals.strings} = ${dashPct.toFixed(2)}% (budget ≤${EM_DASH_BUDGET_PCT}%) · >140: ${totals.long.length} · ؟: ${totals.questions.length} · !: ${totals.exclam.length} · banned: ${totals.banned.length} · review: ${totals.review.length} · glossary-drift: ${totals.glossary.length}`);
  }
}

if (asJson) { console.log(JSON.stringify(areaTotals, null, 2)); }

// ratchet mode: compare against the committed floor
if (ratchet) {
  const floorsPath = path.join(here, 'ratchet.json');
  let floors = {};
  try { floors = JSON.parse(await readFile(floorsPath, 'utf8')); } catch { /* first run commits the floor */ }
  let failed = false;
  const next = {};
  for (const [scope, s] of Object.entries(areaTotals)) {
    const floor = floors[scope] ?? { banned: Infinity, long: Infinity, questions: Infinity, dashPct: Infinity };
    const worse =
      s.bannedCount > (floor.banned ?? 0) ||
      s.over140 > (floor.long ?? 0) ||
      s.questionHeadings > (floor.questions ?? 0) ||
      s.emDash.pct > (floor.dashPct ?? 0);
    if (worse) failed = true;
    next[scope] = {
      banned: Math.min(s.bannedCount, floor.banned ?? s.bannedCount),
      long: Math.min(s.over140, floor.long ?? s.over140),
      questions: Math.min(s.questionHeadings, floor.questions ?? s.questionHeadings),
      dashPct: Math.min(s.emDash.pct, floor.dashPct ?? s.emDash.pct),
    };
    console.error(`ratchet[${scope}] banned ${floor.banned ?? '—'} → ${s.bannedCount}${s.bannedCount > (floor.banned ?? 0) ? ' ✗' : ''}`);
  }
  if (!failed) {
    await writeFile(floorsPath, JSON.stringify(next, null, 2));
    console.error('ratchet: floors held (and tightened where improved)');
  }
  process.exit(failed ? 1 : 0);
}

const anyBad = Object.values(areaTotals).some(s => s.bannedCount || s.over140 || s.questionHeadings || s.emDash.pct > EM_DASH_BUDGET_PCT);
process.exit(anyBad ? 1 : 0);
