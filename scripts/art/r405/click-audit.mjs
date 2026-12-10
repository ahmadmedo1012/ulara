#!/usr/bin/env node
/**
 * r405 click-audit — agent 1's interaction audit for `/` and the
 * public chrome (ember-landing). Two halves, one report:
 *
 * SOURCE half (static, my scope): <button> without an onClick, <a>
 * without href/to — a dead control at birth.
 *
 * DOM half (boot guest → `/`): every interactive element gets
 *   (b) size + hit-test at its centre (targets < 44px or blocked),
 *   (c) disabled/aria-disabled without an accessible reason,
 *   (d) clickable-LOOKING non-interactive (cursor:pointer on a div),
 *   (e) duplicate accessible labels inside ONE nav/menu,
 *   (f) icon-only controls without an accessible name.
 *
 *   npx tsx scripts/art/r405/click-audit.mjs [--json] [--base-url http://localhost:5173]
 * Writes ~/ulara-evidence/r405/landing/click.json (always).
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const json = process.argv.includes('--json');
const baseURLArg = process.argv.indexOf('--base-url');
const baseURL = baseURLArg >= 0 ? process.argv[baseURLArg + 1] : 'http://localhost:5173';

const SCOPE = [
  'frontend/src/pages/LandingPage.tsx',
  'frontend/src/components/landing/world/WorldLanding.tsx',
  'frontend/src/components/landing/world/WorldPublicHeader.tsx',
  'frontend/src/components/landing/world/WorldPublicFooter.tsx',
  'frontend/src/components/landing/world/sections/Hero.tsx',
  'frontend/src/components/landing/world/sections/ProductWindows.tsx',
  'frontend/src/components/landing/world/sections/Pillars.tsx',
  'frontend/src/components/landing/world/sections/Journey.tsx',
  'frontend/src/components/landing/world/sections/Institutions.tsx',
  'frontend/src/components/landing/world/sections/Principles.tsx',
  'frontend/src/components/landing/world/sections/Faq.tsx',
];

/* ── source half: dead-at-birth controls ─────────────────────────── */
const stripComments = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''))
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');

const sourceDead = [];
for (const rel of SCOPE) {
  const clean = stripComments(readFileSync(resolve(repoRoot, rel), 'utf8'));
  const lines = clean.split('\n');
  lines.forEach((l, i) => {
    const ln = i + 1;
    if (/<button(?![^>]*onClick)[^>]*>/.test(l) && !/type="submit"/.test(l)) {
      sourceDead.push({ file: rel, line: ln, kind: 'button-without-onclick', text: l.trim().slice(0, 100) });
    }
    if (/<a(?![a-zA-Z])(?![^>]*\b(href|to)\b)[^>]*>/.test(l) && !/aria-hidden/.test(l)) {
      sourceDead.push({ file: rel, line: ln, kind: 'a-without-href', text: l.trim().slice(0, 100) });
    }
  });
}

/* ── DOM half ───────────────────────────────────────────────────── */
const { launch, bootGuest, listenErrors, settle, wake } = await import('./public-lib.mjs');

const browser = await launch();
const dom = { small: [], blocked: [], disabledNoReason: [], fakeClickable: [], dupLabels: [], iconOnly: [], interactive: 0 };
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const { context, page } = await bootGuest(browser, { baseURL, viewport, theme: 'light' });
    const errors = listenErrors(page);
    await page.goto('/', { waitUntil: 'load', timeout: 30000 });
    await settle(page, { extra: 900 });
    await wake(page);
    await page.waitForTimeout(250);

    const r = await page.evaluate(() => {
      const vw = { w: innerWidth, h: innerHeight };
      const small = [];
      const blocked = [];
      const disabledNoReason = [];
      const fakeClickable = [];
      const dupLabels = [];
      const iconOnly = [];
      let interactive = 0;

      const labelOf = (el) =>
        (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);

      const all = [...document.querySelectorAll('a, button, [role="button"], [role="tab"], [role="link"], [role="switch"], [role="menuitem"], summary')];
      for (const el of all) {
        if (el.closest('[aria-hidden="true"]')) continue;
        interactive += 1;
        const rect = el.getBoundingClientRect();
        const inView = rect.bottom > 0 && rect.top < vw.h && rect.width > 0;
        const label = labelOf(el);
        const role = el.getAttribute('role') ?? el.tagName.toLowerCase();
        const at = { label, role, tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().split(' ')[0] ?? '', inView };

        /* (f) icon-only without a name */
        if (!label && (el.tagName === 'BUTTON' || el.getAttribute('role'))) iconOnly.push(at);

        /* (b) size + hit area — only what is actually on screen now */
        if (inView) {
          if (rect.width < 44 || rect.height < 44) {
            small.push({ ...at, w: Math.round(rect.width), h: Math.round(rect.height) });
          }
          const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          if (!hit || (hit !== el && !el.contains(hit) && !hit.contains(el))) {
            blocked.push({ ...at, x: Math.round(rect.left), y: Math.round(rect.top) });
          }
        }

        /* (c) disabled without an accessible reason */
        if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') {
          const reason = el.getAttribute('title') || el.getAttribute('aria-describedby');
          if (!reason) disabledNoReason.push(at);
        }
      }

      /* (d) clickable-looking non-interactive elements */
      for (const el of document.querySelectorAll('div, span, li, td, p, h1, h2, h3, h4')) {
        if (el.closest('[aria-hidden="true"]')) continue;
        if (el.closest('a, button, summary, [role="button"], [role="tab"], label')) continue; /* the cursor belongs to the interactive ancestor */
        if (el.querySelector('a, button, [role="button"], [role="tab"]')) continue;
        const cs = getComputedStyle(el);
        if (cs.cursor === 'pointer') {
          const rect = el.getBoundingClientRect();
          if (rect.width > 8 && rect.height > 8) {
            fakeClickable.push({ tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().split(' ')[0] ?? '', text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50) });
          }
        }
      }

      /* (e) duplicate labels inside one nav/menu */
      for (const nav of document.querySelectorAll('nav, [role="menubar"], [role="tablist"], footer')) {
        const seen = new Map();
        for (const el of nav.querySelectorAll('a, button')) {
          if (el.closest('[aria-hidden="true"]')) continue;
          const label = labelOf(el);
          if (!label) continue;
          const key = label;
          if (seen.has(key)) dupLabels.push({ nav: (nav.getAttribute('aria-label') || nav.tagName.toLowerCase()), label });
          else seen.set(key, true);
        }
      }

      return { small, blocked, disabledNoReason, fakeClickable, dupLabels, iconOnly, interactive };
    });
    dom.interactive += r.interactive;
    for (const k of ['small', 'blocked', 'disabledNoReason', 'fakeClickable', 'dupLabels', 'iconOnly']) {
      dom[k].push(...r[k].map((x) => ({ ...x, vp: viewport.width })));
    }
    if (errors.length) dom.consoleErrors = [...(dom.consoleErrors ?? []), ...errors];
    await context.close();
  }
} finally {
  await browser.close();
}

const report = {
  generatedAt: new Date().toISOString(),
  route: '/',
  sourceDead,
  dom: {
    interactiveTotal: dom.interactive,
    smallTargets: dom.small,
    blockedTargets: dom.blocked,
    disabledNoReason: dom.disabledNoReason,
    fakeClickable: dom.fakeClickable,
    duplicateLabels: dom.dupLabels,
    iconOnlyWithoutName: dom.iconOnly,
    consoleErrors: dom.consoleErrors ?? [],
  },
  /* the contract: zero dead-at-birth, zero disabled-without-reason,
     zero nameless icon controls */
  verdict: {
    a: sourceDead.length,
    c: dom.disabledNoReason.length,
    f: dom.iconOnly.length,
    pass: sourceDead.length === 0 && dom.disabledNoReason.length === 0 && dom.iconOnly.length === 0,
  },
};

const outDir = resolve(homedir(), 'ulara-evidence/r405/landing');
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'click.json'), JSON.stringify(report, null, 2));

if (json) {
  console.log(JSON.stringify(report, null, 2));
} else {
  const v = report.verdict;
  console.log(`click-audit — / interactive: ${dom.interactive}`);
  console.log(`  (a) dead-at-birth      : ${v.a}${v.a ? '  ✗' : '  ✓'}`);
  for (const d of sourceDead) console.log(`    ${d.file.replace('frontend/src/', '')}:${d.line} ${d.kind}`);
  console.log(`  (b) targets < 44px     : ${dom.small.length}`);
  for (const s of dom.small.slice(0, 12)) console.log(`    [${s.vp}] ${s.cls || s.tag} «${s.label}» ${s.w}×${s.h}`);
  console.log(`      blocked at centre : ${dom.blocked.length}`);
  for (const s of dom.blocked.slice(0, 8)) console.log(`    [${s.vp}] ${s.cls || s.tag} «${s.label}»`);
  console.log(`  (c) disabled no reason : ${v.c}${v.c ? '  ✗' : '  ✓'}`);
  for (const s of dom.disabledNoReason) console.log(`    [${s.vp}] ${s.cls || s.tag} «${s.label}»`);
  console.log(`  (d) fake clickable    : ${dom.fakeClickable.length}`);
  for (const s of dom.fakeClickable.slice(0, 10)) console.log(`    [${s.vp}] ${s.cls || s.tag} «${s.text}»`);
  console.log(`  (e) duplicate labels   : ${dom.dupLabels.length}`);
  for (const s of dom.dupLabels.slice(0, 10)) console.log(`    [${s.vp}] ${s.nav}: «${s.label}»`);
  console.log(`  (f) icon-only nameless : ${v.f}${v.f ? '  ✗' : '  ✓'}`);
  for (const s of dom.iconOnly) console.log(`    [${s.vp}] ${s.cls || s.tag}`);
  console.log(`  console errors         : ${(dom.consoleErrors ?? []).length}`);
  console.log(`→ ${outDir}/click.json`);
}
process.exitCode = report.verdict.pass ? 0 : 1;
