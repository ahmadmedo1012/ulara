/**
 * r405 voice-scan — the AI-voice detector for the public lane
 * (Agent 2 · ember-public). Scans the scope's .tsx/.ts sources for
 * visible Arabic strings and reports:
 *   · banned marketing filler (Part 3 list) with file:line
 *   · em-dash «—» density (visible Arabic lines containing it)
 *   · headings/strings ending in «؟» · exclamation marks
 *   · Arabic runs longer than 140 chars
 *
 * Writes ~/ulara-evidence/r405/public/voice.json and prints a table.
 *   npx tsx scripts/art/r405/voice-scan.mjs [--json] [--files auth]
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { readdir } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const FE = path.join(ROOT, 'frontend/src');
const OUT_DIR = process.env.HOME + '/ulara-evidence/r405/public';

const SCOPE = [
  'pages/AppDownloadPage.tsx', 'pages/AuthPage.tsx', 'pages/RegisterPage.tsx',
  'pages/PublicPages.tsx', 'pages/Error403Page.tsx', 'pages/Error500Page.tsx',
  'pages/MaintenancePage.tsx', 'pages/NotFoundPage.tsx', 'pages/BrandPage.tsx',
  'pages/PlatesPage.tsx',
  'pages/auth', 'pages/legal', 'pages/vision', 'pages/competitions',
  'pages/colleges', 'pages/campus', 'pages/capabilities',
  'components/error', 'components/onboarding',
  'components/landing/world/AuthSidePanel.tsx',
  'components/landing/world/WorldPlatesGallery.tsx',
  'lib/authErrors.ts', 'lib/vision.ts',
];

const BANNED = [
  'في مكان واحد', 'بنقرة', 'بلمسة', 'بسلاسة', 'بكل سهولة', 'كل ما تحتاجه',
  'رحلتك', 'رحلة التعل', 'منظومة متكامل', 'نظام متكامل', 'عالم متكامل',
  'تجربة سلسة', 'تجربة متكاملة', 'تجربة سلس', 'مبتكر', 'ثورة', 'رائدة',
  'الأفضل', 'نمكّنك', 'يمكّنك', 'نساعدك على', 'ليس فقط', 'ارتقِ',
  'اكتشف', 'استكشف', 'انطلق', 'بشكل شامل', 'شاملًا', 'ذكي', 'الذكية',
  'خلال ثوان', 'خلال ثوانٍ', 'لحظية', 'فورية',
];

async function walk(p) {
  const st = await readFile(p, 'utf-8').then(() => 'file').catch(() => null);
  if (st === 'file') return [p];
  const entries = await readdir(p, { withFileTypes: true });
  const out = [];
  for (const e of entries) {
    if (e.name.startsWith('.') || e.name.endsWith('.test.tsx') || e.name.endsWith('.test.ts')) continue;
    out.push(...(await walk(path.join(p, e.name))));
  }
  return out;
}

const stripComments = (src) => src
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  /* a true line comment: only / and spaces before //, never inside a
     string (Arabic copy lines never start with //) */
  .replace(/^[ \t]*(?:\/\/|\*|\/\*).*$/gm, ' ');

const AR = /[\u0600-\u06FF]/;

function scanSource(file, rel) {
  const src = stripComments(file);
  const lines = src.split('\n');
  const findings = [];
  let arabicLines = 0;
  let emDashLines = 0;
  lines.forEach((raw, i) => {
    const line = raw;
    if (!AR.test(line)) return;
    /* ignore import lines and pure-identifier lines (no Arabic text
       longer than a fragment — require 2+ Arabic chars in a rendered
       sense: a line with any Arabic is a text line candidate) */
    arabicLines += 1;
    if (line.includes('—')) {
      emDashLines += 1;
      const texts = line.match(/[\u0600-\u06FF][^'"`<>{}|]*[\u0600-\u06FF]/g) || [];
      findings.push({
        kind: 'em-dash', file: rel, line: i + 1,
        text: (texts.join(' ') || line.trim()).slice(0, 200),
      });
    }
    for (const b of BANNED) {
      if (line.includes(b)) {
        findings.push({ kind: `banned:${b}`, file: rel, line: i + 1, text: line.trim().slice(0, 200) });
      }
    }
    if (/[!]\s*$|![\u0600-\u06FF]/.test(line.replace(/!==|!=/g, ''))) {
      findings.push({ kind: 'exclamation', file: rel, line: i + 1, text: line.trim().slice(0, 200) });
    }
    const runs = line.match(/[\u0600-\u06FF][^'"`<>{}]*[\u0600-\u06FF]/g) || [];
    if (runs.some((r) => r.length > 140)) {
      findings.push({ kind: 'over-140', file: rel, line: i + 1, text: runs.find((r) => r.length > 140).slice(0, 200) });
    }
  });
  /* «؟» in strings that look like headings (h1/h2/h3 props, title=) */
  const q = src.matchAll(/(?:title|kicker|heading|lead|question|q)\s*[:=]\s*["'`]([^"'`]*؟[^"'`]*)["'`]/g);
  for (const m of q) {
    findings.push({ kind: 'question-heading', file: rel, line: 0, text: m[1].slice(0, 200) });
  }
  return { arabicLines, emDashLines, findings };
}

const fileFilter = process.argv.includes('--files')
  ? process.argv[process.argv.indexOf('--files') + 1].split(',')
  : null;

const files = [];
for (const entry of SCOPE) {
  const abs = path.join(FE, entry);
  files.push(...(await walk(abs)));
}
const unique = [...new Set(files)].filter((f) => /\.(tsx|ts)$/.test(f));

const perFile = [];
const allFindings = [];
for (const f of unique) {
  const rel = path.relative(FE, f);
  if (fileFilter && !fileFilter.some((k) => rel.includes(k))) continue;
  const src = await readFile(f, 'utf-8');
  const r = scanSource(src, rel);
  perFile.push({ file: rel, arabicLines: r.arabicLines, emDashLines: r.emDashLines, emDashPct: r.arabicLines ? +((r.emDashLines / r.arabicLines) * 100).toFixed(1) : 0 });
  allFindings.push(...r.findings);
}

const totalArabic = perFile.reduce((a, b) => a + b.arabicLines, 0);
const totalDash = perFile.reduce((a, b) => a + b.emDashLines, 0);
const summary = {
  files: perFile.length,
  arabicTextLines: totalArabic,
  emDashLines: totalDash,
  emDashPct: totalArabic ? +((totalDash / totalArabic) * 100).toFixed(1) : 0,
  findingsCount: allFindings.length,
  byKind: allFindings.reduce((acc, f) => { acc[f.kind] = (acc[f.kind] || 0) + 1; return acc; }, {}),
};

await mkdir(OUT_DIR, { recursive: true });
await writeFile(path.join(OUT_DIR, 'voice.json'), JSON.stringify({ summary, perFile, findings: allFindings }, null, 2));

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(summary, null, 2));
} else {
  console.log(`\nVOICE SCAN — public lane · em-dash density ${summary.emDashPct}% (target ≤ 5%) · findings ${summary.findingsCount}`);
  for (const f of perFile.sort((a, b) => b.emDashPct - a.emDashPct)) {
    if (f.emDashLines > 0 || f.findings) console.log(`  ${String(f.emDashPct).padStart(5)}%  ${f.emDashLines}/${f.arabicLines}  ${f.file}`);
  }
  const kinds = Object.entries(summary.byKind).sort((a, b) => b[1] - a[1]);
  console.log('\nBy kind:', kinds.map(([k, v]) => `${k}=${v}`).join(' · '));
  console.log(`\nFull report → ${OUT_DIR}/voice.json`);
}
process.exit(0);
