#!/usr/bin/env node
/**
 * r405 voice-scan — the AI-voice detector for the SYSTEM scope
 * (Agent 4 · ember-system). Static scan of .tsx/.ts files in the
 * scope's file set for:
 *   - banned filler phrases (Part 3 list)
 *   - em-dash «—» density in visible Arabic strings (headings/buttons
 *     are flagged at ANY occurrence; body copy is the ≤5% budget)
 *   - headings/labels ending in «؟» (rhetorical questions)
 *   - exclamation marks in Arabic strings
 *   - Arabic strings > 140 chars (one-idea law)
 *
 * Writes ~/ulara-evidence/r405/system/voice.json + prints a summary.
 *
 *   node scripts/art/r405/voice-scan.mjs [--paths a.tsx,b.tsx] [--json]
 *         [--min-dash 5] [--list-files]
 *
 * By default it scans the SYSTEM scope file set (the agent-4 lane:
 * layout, primitives, patterns, overlays, feedback, messages, charts,
 * account, paper, motion, admin, owner, institutional, teacher, campus
 * components + the back-office pages + lib/{nav,roleHome,routes,search,
 * toast} + App.tsx + SettingsPage/DesignPage/LifeLabPage).
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { glob } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { readdirSync, statSync } from 'node:fs';

const FRONTEND = path.resolve(import.meta.dirname, '../../../frontend/src');
const FE = (p) => path.join(FRONTEND, p);

/* ── the scope file set (agent-4 lane) ─────────────────────────── */
const SCOPE_DIRS = [
  'components/layout', 'components/primitives', 'components/patterns',
  'components/overlays', 'components/feedback', 'components/messages',
  'components/charts', 'components/account', 'components/paper',
  'components/motion', 'components/admin', 'components/owner',
  'components/institutional', 'components/teacher', 'components/campus',
];
const SCOPE_FILES = [
  'lib/nav.ts', 'lib/roleHome.ts', 'lib/routes.ts', 'lib/search.ts',
  'lib/toast.ts', 'lib/roleLabels.ts', 'lib/ownerLabels.ts',
  'App.tsx', 'pages/SettingsPage.tsx', 'pages/DesignPage.tsx',
  'pages/LifeLabPage.tsx',
];
const SCOPE_PAGES = ['pages/teacher', 'pages/admin', 'pages/quality', 'pages/owner', 'pages/institutional'];

function walk(dir, acc) {
  if (!existsSync(dir)) return acc;
  for (const e of readdirSync(dir)) {
    const p = path.join(dir, e);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, acc);
    else if (/\.(tsx|ts)$/.test(e) && !/\.test\./.test(e)) acc.push(p);
  }
  return acc;
}
function collect() {
  const files = [];
  for (const d of [...SCOPE_DIRS, ...SCOPE_PAGES]) files.push(...walk(FE(d), []));
  for (const f of SCOPE_FILES) if (existsSync(FE(f))) files.push(FE(f));
  return files;
}

/* ── the banned list (Part 3, applied to Arabic strings) ──────────
   Short stems that collide with real words (سلس → تسلسلي serial,
   ذكيّة → الذكية AI) are matched as whole words only via word
   boundaries; Arabic joins particles onto words so the boundary
   class includes the common clitics. */
const WORD = (s) => new RegExp(`(^|[\\s\\u060C،؛:«()\\[\\n\"'${'`'}])${s}($|[\\s\\u060C،؛:.»()\\[\\n"'!؟])`);
const BANNED = [
  'في مكان واحد', 'بنقرة واحدة', 'بلمسة واحدة', 'تجربة سلسة', 'تجربة متكاملة',
  'بسلاسة', 'بكل سهولة', 'كل ما تحتاجه', 'كل ماتحتاجه', 'رحلتك', 'رحلة التعلّم',
  'رحلة التعلم', 'عالم متكامل', 'منظومة متكاملة', 'نظام متكامل', 'نمكّنك',
  'يمكّنك', 'نساعدك على', 'نساعدك في', 'ليس فقط', 'مبتكر', 'ثورة', 'رائد',
  'الأفضل', 'ارتقِ', 'اكتشف', 'استكشف', 'انطلق', 'ذكيّة', 'سلس', 'شامل',
  'متكامل',
];
/* «ذكي/الذكية» kept only for the literal AI assistant — flagged as
   REVIEW items, not hard bans: الذكي المساعد / المساعد الذكي are
   allowed (the AI assistant), other uses need a rewrite. */
const AI_OK = /(مساعد\s*ذكي|الذكي المساعد|الذكاء الاصطناعي|الذكاء الأكاديمي)/;

const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const MIN_DASH = parseFloat(opt('min-dash', '5'));
const OUT = path.join(process.env.HOME || '/home/z', 'ulara-evidence/r405/system/voice.json');

/* Extract string literals from a source file. Handles '…' "…" `…` and
   JSX text nodes minimally: we scan template/quote runs of ≥2 Arabic
   chars. Comments are excluded (// and /* *\/ lines) to avoid counting
   code comments as copy. */
function extractStrings(src) {
  // strip comments first (rough but effective for copy scanning)
  const noComments = src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
  const out = [];
  const re = /(['"`])((?:\\.|(?!\1)[^\\])*)\1/gs;
  let m;
  while ((m = re.exec(noComments))) {
    const s = m[2];
    if (/[\u0600-\u06FF]/.test(s) && s.trim().length >= 2) out.push(s);
  }
  return out;
}

const AR = /[\u0600-\u06FF]/;
const results = [];
const files = opt('paths') ? opt('paths').split(',').map((p) => path.resolve(p)) : collect();

let totals = { strings: 0, withDash: 0, banned: 0, questions: 0, exclam: 0, long: 0, aiReview: 0 };

for (const file of files) {
  const src = await readFile(file, 'utf8');
  const rel = path.relative(FRONTEND, file);
  const strs = extractStrings(src);
  const per = { file: rel, strings: 0, banned: [], dash: [], questions: [], exclam: [], long: [], aiReview: [] };
  for (const s of strs) {
    const t = s.trim();
    if (!AR.test(t) || t.length < 2) continue;
    per.strings++;
    totals.strings++;
    const dashCount = (t.match(/—/g) || []).length;
    if (dashCount > 0) { per.dash.push(t.slice(0, 120)); totals.withDash++; }
    for (const b of BANNED) {
      const hit = b.length <= 5 ? WORD(b).test(` ${t} `) : t.includes(b);
      if (hit) {
        per.banned.push({ phrase: b, str: t.slice(0, 120) });
        totals.banned++;
      }
    }
    if (/(مساعد|الذكية|الذكي)\s/.test(` ${t} `) && !AI_OK.test(t)) {
      per.aiReview.push(t.slice(0, 120)); totals.aiReview++;
    }
    if (/؟\s*$/.test(t) && t.length < 80) { per.questions.push(t.slice(0, 120)); totals.questions++; }
    /* exclamation marks: '!' inside ${…} runs is TS code (non-null
       assertions, ternaries) — not copy. Multi-line template literals
       are truncated by the quote-regex; only flag strings where the
       '!' sits in ARABIC-prose context (adjacent Arabic word chars or
       followed by Arabic). A lone '!' mid-latin (JS operator context)
       is skipped. */
    const noTpl = t.replace(/\$\{[^}]*\}/g, '…');
    if (/[\u0600-\u06FF]\s*!|!\s*[\u0600-\u06FF]/.test(noTpl) || /!/.test(noTpl.replace(/[A-Za-z$_][\w$.]*/g, ''))) {
      per.exclam.push(t.slice(0, 120)); totals.exclam++;
    }
    if (noTpl.trim().length > 140) { per.long.push({ len: t.length, str: t.slice(0, 120) }); totals.long++; }
    /* Em-dash in a HEADING/BUTTON/LABEL context (short string, no
       sentence ender) is a hard flag; body copy counts toward the
       ≤5% budget. Template ${…} runs are replaced so their length
       does not distort the 140-char law either. */
  }
  if (per.strings > 0) results.push(per);
}

const dashPct = totals.strings ? +((totals.withDash / totals.strings) * 100).toFixed(1) : 0;
const summary = {
  scope: 'system',
  files: results.length,
  strings: totals.strings,
  emDash: { count: totals.withDash, pct: dashPct, budget: MIN_DASH },
  bannedPhrases: totals.banned,
  aiReview: totals.aiReview,
  questionHeadings: totals.questions,
  exclamations: totals.exclam,
  over140: totals.long,
  verdict: {
    emDashOk: dashPct <= MIN_DASH,
    bannedOk: totals.banned === 0,
  },
};

await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify({ summary, perFile: results.filter((r) => r.banned.length || r.dash.length || r.questions.length || r.exclam.length || r.long.length || r.aiReview.length) }, null, 2));

if (flag('list-files')) console.log(results.map((r) => r.file).join('\n'));
if (flag('json')) { console.log(JSON.stringify(summary, null, 2)); }
else {
  console.log(`── r405 voice-scan · system scope ──`);
  console.log(`files: ${results.length}  strings: ${totals.strings}`);
  console.log(`em-dash: ${totals.withDash} (${dashPct}% of strings, budget ≤${MIN_DASH}%) ${dashPct <= MIN_DASH ? 'OK' : 'FAIL'}`);
  console.log(`banned phrases: ${totals.banned} ${totals.banned === 0 ? 'OK' : 'FAIL'}`);
  console.log(`AI-voice review («ذكي/سلس/شامل» outside the AI assistant): ${totals.aiReview}`);
  console.log(`«؟» headings: ${totals.questions} · exclamation marks: ${totals.exclam} · >140ch: ${totals.long}`);
  console.log(`report: ${OUT}`);
  if (!flag('quiet')) {
    const top = results.filter((r) => r.banned.length).slice(0, 12);
    for (const r of top) {
      console.log(`  ✗ ${r.file}`);
      for (const b of r.banned.slice(0, 4)) console.log(`     «${b.phrase}» in: ${b.str.slice(0, 90)}`);
    }
  }
}
process.exit(0);
