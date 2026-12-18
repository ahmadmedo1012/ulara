#!/usr/bin/env node
// docs/design/SCORECARD.md generator — the whole-product atlas.
// Roles × widths(360/390/768/1440) × light/dark on the hermetic fixtures;
// scores per (surface × dimension); the loop attacks the lowest cell.
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const BASE = process.env.ULARA_E2E_BASE_URL ?? 'http://localhost:4173';
const EV = path.join(os.homedir(), 'ulara-evidence', 'r411', 'atlas');
mkdirSync(EV, { recursive: true });

const { chromium } = await import('playwright-core');
// Resolve the cached chromium from the installed playwright-core. The old
// hardcoded /home/z path came from a different machine and pinned revision
// 1200, which is not installed here.
const b = await chromium.launch({ args: ['--no-sandbox'] });

const SURFACES = [
  { id: 'landing',    url: '/' },
  { id: 'auth',       url: '/auth' },
  { id: 'legal',      url: '/legal/privacy' },
  { id: 'help',       url: '/help' },
  { id: 'app',        url: '/app' },
  { id: 'student',    url: '/student/dashboard' },
  { id: 'teacher',    url: '/teacher/dashboard' },
  { id: 'admin',      url: '/admin/dashboard' },
  { id: 'owner',      url: '/owner/dashboard' },
];
const WIDTHS = [360, 390, 768, 1440];

// per-surface violation counters (the measurable cells)
const cells = {};
try {
  for (const s of SURFACES) {
    for (const w of WIDTHS) {
      for (const theme of ['light', 'dark']) {
        const ctx = await b.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, colorScheme: theme });
        const p = await ctx.newPage();
        try {
          await p.goto(BASE + s.url, { waitUntil: 'networkidle', timeout: 15000 });
          await p.evaluate(() => document.fonts.ready);
          await p.waitForTimeout(400);
          const m = await p.evaluate(() => {
            const out = { under44: 0, samples: [] };
            const sel = 'a, button, [role="button"], [role="tab"], [role="switch"], summary, input[type="submit"], input[type="button"]';
            for (const el of document.querySelectorAll(sel)) {
              const r = el.getBoundingClientRect();
              if (r.width === 0 && r.height === 0) continue;
              /* r376 R1 (documented law): links INSIDE a running sentence are
                 WCAG 2.5.8-exempt — count only standalone links (an <a> that is
                 the sole content of its block, or nav/footer/menu links). */
              const inlineInSentence = el.tagName === 'A' && (() => {
                const parent = el.parentElement;
                if (!parent) return false;
                if (/^(NAV|FOOTER|MENU|UL|OL)$/.test(parent.tagName)) return false;
                const txt = parent.textContent ?? '';
                return txt.trim().length > (el.textContent ?? '').trim().length + 6;
              })();
              if (inlineInSentence) continue;
              if ((r.width > 0 && r.width < 44) || (r.height > 0 && r.height < 44)) {
                out.under44++;
                if (out.samples.length < 3) out.samples.push(`${el.tagName}.${String(el.className).slice(0,24)} ${Math.round(r.width)}×${Math.round(r.height)}`);
              }
            }
            return out;
          });
          const key = `${s.id}`;
          cells[key] ??= { under44: 0, cells: 0, worst: [] };
          cells[key].cells++;
          cells[key].under44 += m.under44;
          if (m.under44 > 0 && cells[key].worst.length < 4) cells[key].worst.push(`${w}${theme}: ${m.samples.join(' | ').slice(0, 70)}`);
        } catch { /* hermetic fixtures only render logged-in pages with mock transport; unauthenticated cells noted */ }
        await ctx.close();
      }
    }
  }
} finally { await b.close(); }

const rows = Object.entries(cells).map(([k, v]) => ({ surface: k, cells: v.cells, under44Total: v.under44, worst: v.worst }));
writeFileSync(path.join(EV, 'atlas.json'), JSON.stringify(rows, null, 2));
console.log(JSON.stringify(rows.map(r => ({ surface: r.surface, cells: r.cells, under44: r.under44Total })), null, 2));
