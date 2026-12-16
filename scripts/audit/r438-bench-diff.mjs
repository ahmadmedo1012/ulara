#!/usr/bin/env node
/**
 * r438-bench-diff — wave 4: the atom bench vs counterparts.
 *
 * Runs scripts/audit/atom-bench.mjs against APP surfaces (role-seeded)
 * and COUNTERPART public pages (linear/vercel/stripe/notion/duolingo/
 * headspace — read-only), then diffs the atom classes as NUMBERS:
 * median height, font-size, block-padding, radius mode, transition (ms)
 * and shadow presence for button/a/h1/h2/input.
 *
 * Output: per-atom diff table (app median vs the counterparts' median
 * band), ranked by signed delta. The verdict separates ACTIONABLE diffs
 * (padding/hit/transition — tunable inside the house ladder) from
 * BRAND diffs (colour/material — never copied).
 *
 * Usage: npx tsx scripts/audit/r438-bench-diff.mjs [--base URL] [--json out]
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const OUT = process.argv[process.argv.indexOf('--json') > -1 ? process.argv.indexOf('--json') + 1 : '/tmp/r438-bench-diff.json'];
const BASE = (process.argv[process.argv.indexOf('--base') > -1 ? process.argv.indexOf('--base') + 1 : -1] ?? 'http://localhost:5173').replace(/\/+$/, '');
const DIR = '/tmp/r438-bench';
mkdirSync(DIR, { recursive: true });

const APP_SURFACES = [
  { name: 'landing', url: '/', role: 'guest', vp: '1440x900' },
  { name: 'login', url: '/login', role: 'guest', vp: '390x844' },
  { name: 'student-dashboard', url: '/student/dashboard', role: 'STUDENT', vp: '390x844' },
  { name: 'student-library', url: '/student/library', role: 'STUDENT', vp: '390x844' },
  { name: 'settings', url: '/settings', role: 'STUDENT', vp: '390x844' },
  { name: 'teacher-dashboard', url: '/teacher/dashboard', role: 'TEACHER', vp: '1280x900' },
  { name: 'admin-dashboard', url: '/admin/dashboard', role: 'ADMIN', vp: '1280x900' },
  { name: 'owner-dashboard', url: '/owner/dashboard', role: 'OWNER', vp: '1440x900' },
];

const COUNTERPARTS = [
  { name: 'linear', url: 'https://linear.app', vp: '1280x800' },
  { name: 'vercel', url: 'https://vercel.com', vp: '1280x800' },
  { name: 'stripe', url: 'https://stripe.com', vp: '1280x800' },
  { name: 'notion', url: 'https://www.notion.com', vp: '1280x800' },
  { name: 'duolingo', url: 'https://www.duolingo.com', vp: '390x844' },
  { name: 'headspace', url: 'https://www.headspace.com', vp: '390x844' },
];

const bench = (name, url, role, vp) => {
  const file = `${DIR}/${name}.json`;
  try {
    execFileSync('npx', ['tsx', 'scripts/audit/atom-bench.mjs', '--base', BASE, '--url', url,
      ...(role ? ['--role', role] : []), '--viewport', vp, '--json', file],
      { cwd: REPO, timeout: 90_000, stdio: ['ignore', 'ignore', 'pipe'] });
    return JSON.parse(await_read(file));
  } catch (e) {
    try { return JSON.parse(await_read(file)); } catch { return { error: String(e.message ?? e).slice(0, 120) }; }
  }
};
import { readFileSync } from 'node:fs';
const await_read = (f) => readFileSync(f, 'utf8');

/* aggregate an atom dump → per-class stats (atom-bench nests under .atoms) */
const stats = (dump) => {
  const atoms = dump?.atoms ?? dump ?? {};
  const out = {};
  for (const [sel, dumprows] of Object.entries(atoms)) {
    const rows = dumprows?.rows;
    if (!rows?.length) continue;
    const nums = (f) => rows.map((r) => f(r)).filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
    const med = (a) => (a.length ? a[Math.floor(a.length / 2)] : null);
    const heights = nums((r) => r.h);
    const fonts = nums((r) => parseFloat(r.font));
    const trans = nums((r) => (r.transition === 'none' ? 0 : r.transition.split(',').map((x) => parseFloat(x.trim()) * 1000).reduce((a, b) => Math.max(a, b), 0)));
    const radii = rows.map((r) => r.radius);
    const mode = (a) => {
      const m = new Map();
      for (const v of a) m.set(v, (m.get(v) ?? 0) + 1);
      return [...m.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
    };
    out[sel] = {
      n: rows.length,
      h: med(heights), font: med(fonts),
      pad: med(rows.map((r) => parseFloat(r.pad.split(' ')[0])).filter(Number.isFinite).sort((a, b) => a - b)),
      radius: mode(radii), trans: med(trans),
      shadowed: Math.round(rows.filter((r) => r.shadow !== '0').length / rows.length * 100),
    };
  }
  return out;
};

const dump = {};
for (const s of APP_SURFACES) dump[`app/${s.name}`] = bench(s.name, s.url, s.role, s.vp);
for (const c of COUNTERPARTS) dump[`ref/${c.name}`] = bench(c.name, c.url, null, c.vp);

const statsOut = {};
for (const [k, v] of Object.entries(dump)) statsOut[k] = v.error ? { error: v.error } : stats(v);

/* diff: each app surface vs the counterparts' median band per atom */
const CLASSES = ['button', 'a', 'h1', 'h2', 'input', '[class*="card"]'];
const refMed = {};
for (const cls of CLASSES) {
  const vals = { h: [], font: [], pad: [], trans: [] };
  for (const [k, st] of Object.entries(statsOut)) {
    if (!k.startsWith('ref/') || st.error || !st[cls]) continue;
    for (const key of Object.keys(vals)) if (st[cls][key] != null) vals[key].push(st[cls][key]);
  }
  const med = (a) => (a.length ? a.sort((x, y) => x - y)[Math.floor(a.length / 2)] : null);
  refMed[cls] = { h: med(vals.h), font: med(vals.font), pad: med(vals.pad), trans: med(vals.trans), refs: vals.h.length };
}

const table = [];
for (const [k, st] of Object.entries(statsOut)) {
  if (!k.startsWith('app/') || st.error) continue;
  for (const cls of CLASSES) {
    if (!st[cls] || !refMed[cls]) continue;
    const d = (a, b) => (a != null && b ? Math.round((a - b) * 10) / 10 : null);
    table.push({
      surface: k.replace('app/', ''), cls,
      appH: st[cls].h, refH: refMed[cls].h, dH: d(st[cls].h, refMed[cls].h),
      appFont: st[cls].font, refFont: refMed[cls].font, dFont: d(st[cls].font, refMed[cls].font),
      appPad: st[cls].pad, refPad: refMed[cls].pad, dPad: d(st[cls].pad, refMed[cls].pad),
      appTrans: st[cls].trans, refTrans: refMed[cls].trans, dTrans: d(st[cls].trans, refMed[cls].trans),
      appRadius: st[cls].radius, appShadow: st[cls].shadowed,
    });
  }
}
const result = { refMed, table, stats: statsOut };
writeFileSync(OUT, JSON.stringify(result, null, 1));
/* console verdict */
const fmt = (v) => (v == null ? '—' : String(v));
for (const t of table) {
  console.log(
    `${t.surface.padEnd(18)} ${t.cls.padEnd(16)} h ${fmt(t.appH)}vs${fmt(t.refH)} (${fmt(t.dH)}) · font ${fmt(t.appFont)}vs${fmt(t.refFont)} · pad ${fmt(t.appPad)}vs${fmt(t.refPad)} · trans ${fmt(t.appTrans)}vs${fmt(t.refTrans)}ms · r=${t.appRadius}`,
  );
}
console.log('\nrefMed', JSON.stringify(refMed));
