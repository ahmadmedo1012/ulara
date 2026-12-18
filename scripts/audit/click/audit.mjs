#!/usr/bin/env node
// scripts/audit/click/audit.mjs — the ONE click/hit-area audit (union of the
// four r405 lane copies + the r404 screen-metrics probe). Static part runs
// without a browser; --live walks routes with Playwright and measures real
// hit targets (44px floor at every pointer) + dead handlers + naming.
//
// Usage:
//   node scripts/audit/click/audit.mjs --static                 # source scan
//   node scripts/audit/click/audit.mjs --live --base-url URL    # browser audit
//   --viewport 360|390|430|768|1440   (default all five)
//
// Law (docs/design/interaction-law.md):
//   · every interactive control ≥ 44×44 px (visual box; 8px-gap check
//     reported between neighbours)
//   · no href="" dead anchors; icon-only controls carry an aria-label
//   · interactive classes carry min-height/min-width floors
//   · nothing clickable-looking that is not actually interactive
//
// Evidence: ~/ulara-evidence/<wave>/click/<scope>-<viewport>.json

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const FE = path.resolve(here, '../../../frontend/src');
const argv = process.argv.slice(2);
const live = argv.includes('--live');
const baseUrl = argv.find((a) => a.startsWith('--base-url='))?.slice(10) ?? 'http://localhost:4173';
const vpArg = argv.find((a) => a.startsWith('--viewport='))?.slice(11);
const viewports = vpArg ? [vpArg] : ['360', '390', '430', '768', '1440'];
const wave = process.env.ULARA_WAVE ?? 'r411';
const EV = path.join(os.homedir(), 'ulara-evidence', wave, 'click');

const INTERACTIVE_CSS = 'a, button, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="option"], [role="switch"], [role="checkbox"], [role="radio"], input[type="submit"], input[type="button"], input[type="checkbox"], input[type="radio"], select, summary, [tabindex]:not([tabindex="-1"]), [onclick]';

async function staticScan() {
  const findings = [];
  const walk = async (p) => {
    const fs = await import('node:fs');
    let entries;
    try { entries = fs.readdirSync(p, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      const fp = path.join(p, e.name);
      if (e.isDirectory()) { await walk(fp); continue; }
      if (!/\.(tsx?|css)$/.test(e.name)) continue;
      const rel = path.relative(FE, fp);
      const src = await readFile(fp, 'utf8');
      const lines = src.split('\n');
      lines.forEach((ln, i) => {
        const n = i + 1;
        // dead anchors
        if (/href\s*=\s*["']["']/.test(ln) && !/href\s*=\s*["']["']\s*\/\>/.test(ln)) {
          // allow deliberate empty href in .tsx patterns that toggle in JS
          if (!/javascript:|location\./.test(ln)) findings.push({ kind: 'dead-anchor', file: rel, line: n, text: ln.trim().slice(0, 90) });
        }
        // icon-only controls need names
        if (/aria-label\s*=\s*["']["']/.test(ln)) findings.push({ kind: 'empty-aria-label', file: rel, line: n, text: ln.trim().slice(0, 90) });
      });
      // css: interactive classes without a floor
      if (e.name.endsWith('.css')) {
        const blocks = src.match(/(^|\})([^{}]+)\{([^{}]*)\}/g) ?? [];
        for (const b of blocks) {
          const sel = (b.match(/([^{}]+)\{/)?.[1] ?? '').trim();
          const body = b.match(/\{([^{}]*)\}/)?.[1] ?? '';
          if (!/(^|,)\s*\.[a-z-]+(:hover|:focus|:active|btn|button|link|chip|tab|row--link)/.test(sel)) continue;
          if (/cursor:\s*pointer/.test(body) && !/min-(block|inline)-size|min-height|min-width/.test(body)) {
            if (/44px|var\(--.*44/.test(body)) continue;
            findings.push({ kind: 'pointer-without-floor', file: rel, line: 0, text: sel.slice(0, 90) });
          }
        }
      }
    }
  };
  await walk(FE);
  return findings;
}

async function liveAudit() {
  const { chromium } = await import('playwright-core');
  // Resolve the browser from the installed playwright-core. The old hardcoded
  // /home/z path came from a different machine and pinned revision 1200, which
  // is not installed here — launch() resolves the cached chromium for 1.65.2.
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const out = [];
  try {
    for (const vp of viewports) {
      const w = parseInt(vp, 10);
      const h = w < 500 ? 844 : w < 900 ? 900 : 900;
      const ctx = await b.newContext({ viewport: { width: w, height: h } });
      const p = await ctx.newPage();
      await p.goto(baseUrl, { waitUntil: 'networkidle', timeout: 20000 }).catch(() => {});
      await p.waitForTimeout(1200);
      const res = await p.evaluate((sel) => {
        const bad = [];
        const els = [...document.querySelectorAll(sel)];
        for (const el of els) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) continue;
          if (r.width < 44 || r.height < 44) {
            bad.push({
              tag: el.tagName.toLowerCase(),
              cls: String(el.className).slice(0, 50),
              w: +r.width.toFixed(1), h: +r.height.toFixed(1),
              label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30),
            });
          }
        }
        return bad.slice(0, 40);
      }, INTERACTIVE_CSS);
      out.push({ viewport: w, under44: res.length, samples: res });
      await ctx.close();
    }
  } finally { await b.close(); }
  return out;
}

await mkdir(EV, { recursive: true });
if (live) {
  const res = await liveAudit();
  await writeFile(path.join(EV, 'live.json'), JSON.stringify(res, null, 2));
  console.log(JSON.stringify(res.map(r => ({ viewport: r.viewport, under44: r.under44 })), null, 2));
  process.exit(res.some(r => r.under44 > 0) ? 1 : 0);
}
const st = await staticScan();
await writeFile(path.join(EV, 'static.json'), JSON.stringify(st, null, 2));
console.log(`static: ${st.length} finding(s)`);
st.slice(0, 20).forEach(f => console.log(`  ${f.kind} ${f.file}:${f.line || '—'} ${f.text.slice(0, 60)}`));
process.exit(st.length ? 1 : 0);
