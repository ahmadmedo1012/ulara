#!/usr/bin/env node
/**
 * r405 voice-scan — the AI-sound detector for ONE scope's visible copy.
 *
 * Scans the scope's .tsx/.ts files for visible Arabic strings and reports:
 *   · banned filler phrases (the r405 voice law, Part 3)
 *   · em-dash «—» density per file and across the scope (target ≤ 5 % of
 *     text nodes; allowed only for ranges/attributions/placeholders)
 *   · headings/labels/buttons/tabs/toasts that END with «؟» (rhetorical
 *     questions) or carry «!»
 *   · visible strings > 140 characters (labels should be short)
 *   · game vocabulary (inherits the r376 law)
 *
 *   node scripts/art/r405/voice-scan.mjs --scope student [--json] [--strict]
 *
 * Writes ~/ulara-evidence/r405/<scope>/voice.json and prints a compact
 * table. --strict exits 1 on any banned phrase; default exits 0 (report
 * only). Em-dash ratio > 5 % is ALWAYS a failure line in the summary.
 */
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, relative, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../../');
const srcRoot = join(repoRoot, 'frontend/src');
const argv = process.argv.slice(2);
const scopeArg = argv.find((a) => a.startsWith('--scope='))?.slice(8)
  ?? argv[argv.indexOf('--scope') + 1] ?? 'student';
const json = argv.includes('--json');
const strict = argv.includes('--strict');

/* ── the scope → the file roots it owns (r405 Part 8, agent 3) ──── */
const SCOPES = {
  student: [
    'pages/student',
    'pages/exams',
    'pages/community',
    'pages/DocumentViewerPage.tsx',
    'components/student',
    'components/player',
    'components/pdf',
    'components/gamification',
    'components/community',
    'components/curriculum',
    'components/ai',
  ],
};

/* ── the law (r405 Part 3) ─────────────────────────────────────── */
const BANNED = [
  'في مكان واحد',
  'بنقرة واحدة', 'بلمسة واحدة', 'بنقرة', 'بلمسة',
  'تجربة سلسة', 'تجربة متكاملة', 'تجربة سلسة وممتعة',
  'بسلاسة', 'بكل سهولة', 'بسهولة',
  'كل ما تحتاجه', 'كل ما تحتاج إليه',
  'رحلتك', 'رحلة التعلّم', 'رحلة التعلم', 'رحلتك التعليمية',
  'عالم متكامل', 'منظومة متكاملة', 'نظام متكامل',
  'مبتكر', 'ثورة', 'رائد', 'الأفضل', 'قوة',
  'ارتقِ', 'اكتشف', 'استكشف', 'انطلق',
  'نمكّنك', 'يمكّنك', 'نساعدك على',
  'ليس فقط', 'بل أيضاً', 'بل أيضًا',
  /* game vocabulary (the r376 law rides along) */
  'مكافأة', 'مكافآت', 'شعلة', 'رانك', 'وسام', 'سلسلة أيام',
];
/* «ذكي/الذكية» is allowed ONLY for the literal AI assistant; the
   regex anchors on Arabic letter boundaries so «التذكيرات» never
   false-positives on its «ذكي» substring. */
const SMART_WORDS = ['ذكي', 'الذكية', 'الذكاء الاصطناعي'];
const SMART_RE = /(?<![\u0621-\u065F])(?:ذكي|الذكية)(?![\u0621-\u065F])/;
const AI_FILES = ['AiAssistantPage', 'components/ai/', 'aiReplyFormat', 'DashboardPage', 'LectureAuthoring', 'ResearchPage'];

const EXCLUDE = [
  /\/__tests__\//, /\.test\./, /\.spec\./, /\/tests\//,
  /\/fixtures\//, /type[A-Z]\.ts$/, /types\.ts$/,
];

/* a "visible string" heuristic: single-line quoted runs carrying Arabic */
const STRING_RE = /(['"`])((?:\\.|(?!\1)[^\n])*?)\1/g;
const AR_RUN = /[\u0600-\u06FF]/;

function isCodeish(s) {
  /* classNames, ids, keys, enum values, hex, URLs: not visible copy */
  if (/^[a-z0-9\-_.:/\\ ]+$/i.test(s) && !AR_RUN.test(s)) return true;
  if (/^(aria-|data-|var\(--|@|[.#/]|[a-z]+[-_])[a-z0-9-]*$/i.test(s) && !AR_RUN.test(s)) return true;
  return false;
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (name === 'node_modules' || name.startsWith('.')) continue;
      yield* walk(p);
    } else if (/\.(tsx|ts)$/.test(name)) {
      yield p;
    }
  }
}

const findings = [];
let totalNodes = 0;
let emDashNodes = 0;
const files = [];

for (const rel of SCOPES[scopeArg] ?? []) {
  const abs = join(srcRoot, rel);
  if (!existsSync(abs)) continue;
  const isFile = statSync(abs).isFile();
  const paths = isFile ? [abs] : [...walk(abs)];
  for (const p of paths) {
    const relPath = relative(repoRoot, p);
    if (EXCLUDE.some((re) => re.test(relPath))) continue;
    const src = readFileSync(p, 'utf8');
    const lines = src.split('\n');
    const perFile = { file: relPath, nodes: 0, emDash: 0, banned: [], questions: 0, excl: 0, long: 0, smart: 0 };
    let m;
    STRING_RE.lastIndex = 0;
    while ((m = STRING_RE.exec(src))) {
      const s = m[2];
      if (!AR_RUN.test(s)) continue;
      if (isCodeish(s)) continue;
        /* comments are not visible copy — drop the line's commented part */
  let line = src.slice(src.indexOf(m[0]) - 0, 0);
  void line;
  const before = src.slice(0, m.index);
  const lineStart = before.lastIndexOf('\n') + 1;
  const lineHead = src.slice(lineStart, m.index);
  if (/^(\s*(\/\/|\/\*|\*))/.test(lineHead)) continue;
  if (lineHead.includes('//') && !lineHead.includes('http')) continue;
  if (s.trim().length < 2) continue;
      totalNodes += 1;
      perFile.nodes += 1;
      const isAiFile = AI_FILES.some((f) => relPath.includes(f));
      if (s.includes('—')) {
        emDashNodes += 1;
        perFile.emDash += 1;
        findings.push({ file: relPath, rule: 'em-dash', text: s.slice(0, 90) });
      }
      for (const b of BANNED) {
        if (s.includes(b)) {
          perFile.banned.push({ term: b, text: s.slice(0, 90) });
          findings.push({ file: relPath, rule: `banned:${b}`, text: s.slice(0, 90) });
        }
      }
      if (!isAiFile && SMART_RE.test(s)) {
        perFile.smart += 1;
        findings.push({ file: relPath, rule: 'smart-word', text: s.slice(0, 90) });
      }
      if (/[؟?]\s*['"`]?\s*$/.test(s.trim()) || /؟\s*$/.test(s.trim())) {
        if (s.trim().length < 60) {
          perFile.questions += 1;
          findings.push({ file: relPath, rule: 'question-heading', text: s.slice(0, 90) });
        }
      }
      if (/!\s*$/.test(s.trim()) && AR_RUN.test(s)) {
        perFile.excl += 1;
        findings.push({ file: relPath, rule: 'exclamation', text: s.slice(0, 90) });
      }
      if (s.trim().length > 140) {
        perFile.long += 1;
        findings.push({ file: relPath, rule: 'too-long', text: `${s.trim().length}ch: ${s.slice(0, 70)}` });
      }
    }
    if (perFile.nodes > 0 || perFile.banned.length) files.push(perFile);
  }
}

const emDashPct = totalNodes ? Math.round((emDashNodes / totalNodes) * 1000) / 10 : 0;
const summary = {
  scope: scopeArg,
  files: files.length,
  textNodes: totalNodes,
  emDashNodes,
  emDashPct,
  emDashTarget: '≤ 5%',
  emDashPass: emDashPct <= 5,
  bannedCount: findings.filter((f) => f.rule.startsWith('banned')).length,
  questionHeadings: findings.filter((f) => f.rule === 'question-heading').length,
  exclamations: findings.filter((f) => f.rule === 'exclamation').length,
  overlong: findings.filter((f) => f.rule === 'too-long').length,
  smartWords: findings.filter((f) => f.rule === 'smart-word').length,
  strict,
};

const evDir = join(homedir(), 'ulara-evidence/r405', scopeArg);
mkdirSync(evDir, { recursive: true });
writeFileSync(join(evDir, 'voice.json'), JSON.stringify({ summary, files, findings }, null, 2));

if (json) {
  console.log(JSON.stringify({ summary, files, findings }, null, 2));
} else {
  const worst = files.filter((f) => f.banned.length || f.emDash || f.questions || f.excl || f.long || f.smart)
    .sort((a, b) => b.banned.length - a.banned.length || b.emDash - a.emDash).slice(0, 40);
  console.log(`\nvoice-scan · scope=${scopeArg} · ${files.length} files · ${totalNodes} text nodes`);
  console.log(`em-dash: ${emDashNodes}/${totalNodes} = ${emDashPct}% ${summary.emDashPass ? '(ok)' : '(FAIL > 5%)'}`);
  console.log(`banned: ${summary.bannedCount} · question-headings: ${summary.questionHeadings} · exclamations: ${summary.exclamations} · overlong: ${summary.overlong} · smart-words: ${summary.smartWords}\n`);
  for (const f of worst) {
    console.log(`${f.file} — nodes:${f.nodes} em-dash:${f.emDash} banned:${f.banned.length} ؟:${f.questions} !:${f.excl} long:${f.long} smart:${f.smart}`);
    for (const b of f.banned.slice(0, 6)) console.log(`   ✗ «${b.term}» — ${b.text}`);
  }
}
const fail = summary.bannedCount > 0 || !summary.emDashPass;
if (strict && fail) process.exit(1);
