/* r395 round-0b probe (reviewer B) — INDEPENDENT capture + a11y/break audit.
 * Hermetic: built SPA on vite preview :5311, repo mock transport + seedSession.
 * Modes (argv): evidence | surfaces | a11y | break
 *   evidence — course detail + lecture player, 2vp x 2 themes, settled >=2.6s
 *   surfaces — the 5 producer-touched routes re-shot (job 2)
 *   a11y     — keyboard-tab focus shots + contrast sampler + names/labels/headings/targets
 *   break    — break-the-widget on the player's checkpoint/transcript/video controls
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE ?? 'http://127.0.0.1:5311';
const ROOT = '/tmp/r395-reviews/round0b';
const MODE = process.argv[2] ?? 'evidence';

const mockMod = await import('/tmp/r395-reviews/fixtures-bundle.mjs');
const apiMod = await import('/tmp/r395-reviews/api-fixtures-bundle.mjs');

const VPS = [
  ['desk', { width: 1440, height: 900 }],
  ['phone', { width: 390, height: 844 }],
];
const THEMES = ['light', 'dark'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function settle(p, vp) {
  // wait >=2.6s so chart entrance animations finish (round-0 law)
  await p.waitForTimeout(2600);
  const H = await p.evaluate(() => {
    const sc = document.querySelector('.content');
    return sc ? Math.min(sc.scrollHeight + 80, 4400) : 900;
  });
  await p.setViewportSize({ width: vp.width, height: H });
  await p.waitForTimeout(900);
  await p.evaluate(() => {
    const css = 'height:auto!important;max-height:none!important;overflow:visible!important';
    for (const sel of ['.content', 'main.main', '.has-shell']) {
      for (const el of document.querySelectorAll(sel)) el.style.cssText += ';' + css;
    }
  });
  await p.waitForTimeout(600);
}

async function newCtx(browser, { viewport, theme, overrides = [] } = {}) {
  const ctx = await browser.newContext({ viewport, locale: 'ar' });
  await mockMod.installMockApi(ctx, {
    sessionUser: apiMod.STUDENT_USER,
    selectedInstitution: true,
    overrides,
  });
  await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme });
  await ctx.addInitScript(() => {
    try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {}
  });
  return ctx;
}

/* ── contrast sampler (WCAG 1.4.3/1.4.11) ─────────────────────────── */
function luminance(r, g, b) {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function ratio(rgb1, rgb2) {
  const L1 = luminance(...rgb1), L2 = luminance(...rgb2);
  const [hi, lo] = L1 > L2 ? [L1, L2] : [L2, L1];
  return (hi + 0.05) / (lo + 0.05);
}
function parseColor(s) {
  const m = s.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
  return m ? { rgb: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] } : null;
}

async function sampleContrast(page) {
  return page.evaluate(() => {
    function lum(r, g, b) {
      const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    }
    function ratio(a, b) {
      const L1 = lum(...a), L2 = lum(...b);
      const [hi, lo] = L1 > L2 ? [L1, L2] : [L2, L1];
      return (hi + 0.05) / (lo + 0.05);
    }
    function parse(s) {
      const m = s.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
      return m ? { rgb: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] } : null;
    }
    function bgOf(el) {
      let n = el;
      for (let i = 0; i < 24 && n && n !== document.documentElement; i++) {
        const cs = getComputedStyle(n);
        if (cs.backgroundImage && cs.backgroundImage !== 'none') return { grad: true };
        const c = parse(cs.backgroundColor);
        if (c && c.a > 0.85) return { rgb: c.rgb };
        n = n.parentElement;
      }
      return { rgb: [255, 255, 255] };
    }
    const out = [];
    const seen = new Set();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node; let count = 0;
    while ((node = walker.nextNode()) && count < 900) {
      const txt = node.textContent.trim();
      if (txt.length < 2) continue;
      const el = node.parentElement;
      if (!el) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      count++;
      const fg = parse(cs.color); if (!fg) continue;
      const bg = bgOf(el); if (bg.grad) continue;
      const fs = parseFloat(cs.fontSize); const fw = +cs.fontWeight >= 700;
      const large = fs >= 24 || (fs >= 18.67 && fw);
      const need = large ? 3 : 4.5;
      const cr = ratio(fg.rgb, bg.rgb);
      const key = cs.color + '|' + bg.rgb.join(',');
      if (cr < need && !seen.has(key)) {
        seen.add(key);
        out.push({
          ratio: +cr.toFixed(2), need,
          fg: cs.color, bg: bg.rgb.join(','),
          fontSize: cs.fontSize, fontWeight: cs.fontWeight,
          text: txt.slice(0, 40), tag: el.tagName, cls: (el.className || '').toString().slice(0, 60),
        });
      }
    }
    out.sort((a, b) => a.ratio - b.ratio);
    return out.slice(0, 24);
  });
}

async function auditDom(page) {
  return page.evaluate(() => {
    const res = { headings: [], unnamedControls: [], unlabeled: [], smallTargets: [] };
    for (const h of document.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
      const t = h.textContent.trim();
      if (t) res.headings.push(h.tagName + ':' + t.slice(0, 50));
    }
    const nameOf = (el) => (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.textContent || '').trim();
    for (const el of document.querySelectorAll('button, a, [role="button"], [role="tab"]')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      const named = nameOf(el).length > 0;
      if (!named) res.unnamedControls.push({ tag: el.tagName, cls: (el.className || '').toString().slice(0, 50), text: el.textContent.trim().slice(0, 30) });
      const hasText = el.textContent.trim().length > 0;
      if (!hasText) { // icon-only → target size check
        const w = Math.round(r.width); const h2 = Math.round(r.height);
        if (w < 44 || h2 < 44) {
          let effW = w, effH = h2;
          for (const pseudo of ['::before', '::after']) {} // (borders/padding included in rect)
          res.smallTargets.push({ w, h: h2, cls: (el.className || '').toString().slice(0, 50), label: el.getAttribute('aria-label') || '' });
        }
      }
    }
    for (const el of document.querySelectorAll('input, select, textarea')) {
      if (el.type === 'hidden') continue;
      const id = el.id;
      const label = (id && document.querySelector(`label[for="${id}"]`)) || el.closest('label');
      const named = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || label;
      if (!named) res.unlabeled.push({ tag: el.tagName, type: el.type, cls: (el.className || '').toString().slice(0, 50), placeholder: el.placeholder || '' });
    }
    return res;
  });
}

const browser = await chromium.launch();
const consoleBuckets = [];

async function capture(page, vp, theme, name, path, out, opts = {}) {
  const errors = [];
  const onCon = (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); };
  page.on('console', onCon);
  try {
    if (opts.before) await opts.before();
    await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 30000 });
    if (opts.afterLoad) await opts.afterLoad();
    await settle(page, vp);
    const file = `${out}/${vp === VPS[0][1] ? 'desk' : 'phone'}-${theme}-${name}.png`;
    await page.screenshot({ path, fullPage: false });
    console.log(`OK ${theme} ${name} errors=${errors.length}`);
    return { name, theme, file, errors: errors.slice(0, 3) };
  } catch (e) {
    console.log(`ERR ${theme} ${name}: ${String(e).slice(0, 140)}`);
    return { name, theme, error: String(e).slice(0, 200) };
  } finally {
    page.off('console', onCon);
  }
}

const manifest = { evidence: [], surfaces: [], a11y: [], break: [] };

/* ══ JOB 1a — evidence: course detail + lecture player ══ */
if (MODE === 'evidence' || MODE === 'all') {
  const OUT = `${ROOT}/student`;
  mkdirSync(OUT, { recursive: true });
  for (const [vpName, vp] of VPS) {
    for (const theme of THEMES) {
      const ctx = await newCtx(browser, { viewport: vp, theme });
      const page = await ctx.newPage();
      // click into a course detail from /student/courses (fallback: direct goto)
      const shot = async (name, path, opts) => {
        const file = `${OUT}/${vpName}-${theme}-${name}.png`;
        try {
          await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 30000 });
          if (opts?.afterLoad) await opts.afterLoad();
          await settle(page, vp);
          await page.screenshot({ path: file, fullPage: false });
          writeFileSync(file + '.txt', await page.evaluate(() => document.body.innerText));
          manifest.evidence.push({ vp: vpName, theme, name, file, ok: true });
          console.log(`OK ${vpName}/${theme} ${name}`);
        } catch (e) {
          manifest.evidence.push({ vp: vpName, theme, name, error: String(e).slice(0, 200) });
          console.log(`ERR ${vpName}/${theme} ${name}: ${String(e).slice(0, 120)}`);
        }
      };
      // courses list → CLICK into the offering
      await page.goto(BASE + '/student/courses', { waitUntil: 'networkidle', timeout: 30000 });
      await sleep(1200);
      let clicked = false;
      try {
        const link = page.locator(`a[href*="${apiMod.OFFERING_ID}"]`).first();
        await link.click({ timeout: 5000 });
        await page.waitForURL(`**/courses/${apiMod.OFFERING_ID}**`, { timeout: 10000 });
        clicked = true;
      } catch { /* fallback below */ }
      await settle(page, vp);
      await page.screenshot({ path: `${OUT}/${vpName}-${theme}-course-detail.png`, fullPage: false });
      writeFileSync(`${OUT}/${vpName}-${theme}-course-detail.png.txt`, await page.evaluate(() => document.body.innerText));
      manifest.evidence.push({ vp: vpName, theme, name: 'course-detail', file: `${OUT}/${vpName}-${theme}-course-detail.png`, clicked });
      console.log(`OK ${vpName}/${theme} course-detail clicked=${clicked}`);
      // lecture player (direct deep link)
      await shot('lecture-player', `/student/lectures/${apiMod.LECTURE_ID}`);
      await ctx.close();
    }
  }
}

/* ══ JOB 2 — producer-touched surfaces re-shoot ══ */
if (MODE === 'surfaces' || MODE === 'all') {
  const OUT = `${ROOT}/surfaces`;
  mkdirSync(OUT, { recursive: true });
  const ROUTES = [
    ['courses', '/student/courses'],
    ['dashboard', '/student/dashboard'],
    ['profile', '/student/profile'],
    ['gamification', '/student/gamification'],
    ['alerts', '/student/alerts'],
  ];
  for (const [vpName, vp] of VPS) {
    for (const theme of THEMES) {
      const ctx = await newCtx(browser, { viewport: vp, theme });
      const page = await ctx.newPage();
      for (const [name, path] of ROUTES) {
        const file = `${OUT}/${vpName}-${theme}-${name}.png`;
        try {
          await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 30000 });
          await settle(page, vp);
          await page.screenshot({ path: file, fullPage: false });
          writeFileSync(file + '.txt', await page.evaluate(() => document.body.innerText));
          manifest.surfaces.push({ vp: vpName, theme, name, file, ok: true });
          console.log(`OK ${vpName}/${theme} ${name}`);
        } catch (e) {
          manifest.surfaces.push({ vp: vpName, theme, name, error: String(e).slice(0, 200) });
          console.log(`ERR ${vpName}/${theme} ${name}`);
        }
      }
      await ctx.close();
    }
  }
}

/* ══ JOB 1c — a11y audit ══ */
if (MODE === 'a11y' || MODE === 'all') {
  const OUT = `${ROOT}/a11y`;
  mkdirSync(OUT, { recursive: true });
  const TARGETS = [
    ['course-detail', `/student/courses/${apiMod.OFFERING_ID}`],
    ['lecture-player', `/student/lectures/${apiMod.LECTURE_ID}`],
  ];
  for (const [vpName, vp] of [['desk', VPS[0][1]], ['phone', VPS[1][1]]]) {
    for (const theme of THEMES) {
      const ctx = await newCtx(browser, { viewport: vp, theme });
      const page = await ctx.newPage();
      const rec = { vp: vpName, theme, routes: {} };
      for (const [name, path] of TARGETS) {
        await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 30000 });
        await sleep(2600);
        rec.routes[name] = {
          dom: await auditDom(page),
          contrast: await sampleContrast(page),
        };
        // keyboard-tab: 12 stops, screenshot at stop 12 + record focus info
        const focusInfo = [];
        for (let i = 0; i < 12; i++) {
          await page.keyboard.press('Tab');
          await sleep(60);
          focusInfo.push(await page.evaluate(() => {
            const el = document.activeElement;
            if (!el || el === document.body) return 'body';
            const cs = getComputedStyle(el);
            const r = el.getBoundingClientRect();
            return {
              tag: el.tagName, label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30),
              outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor,
              boxShadow: cs.boxShadow.slice(0, 60),
              y: Math.round(r.y), h: Math.round(r.height),
            };
          }));
        }
        const focusFile = `${OUT}/${vpName}-${theme}-${name}-focus.png`;
        await page.screenshot({ path: focusFile, fullPage: false });
        rec.routes[name].focus = focusInfo;
        rec.routes[name].focusShot = focusFile;
        console.log(`OK a11y ${vpName}/${theme} ${name}`);
      }
      manifest.a11y.push(rec);
      await ctx.close();
    }
  }
  writeFileSync(`${OUT}/a11y.json`, JSON.stringify(manifest.a11y, null, 2));
}

/* ══ JOB 1d — break the widget ══ */
if (MODE === 'break' || MODE === 'all') {
  const OUT = `${ROOT}/break`;
  mkdirSync(OUT, { recursive: true });
  const VP = VPS[0][1];
  const LONG = (n) => 'هذا نصٌّ عربيٌّ طويل جداً يُختبر به عرض التخطيط عند التمرير والالتفاف والاقتصاص '.repeat(Math.ceil(n / 60)).slice(0, n);

  // scenario payloads
  const longLecture = {
    ...apiMod.LECTURE_DETAIL,
    title: LONG(120),
    description: LONG(200),
    chapters: [
      { id: 'chp_x1', title: LONG(90), startSec: 0, endSec: 240, ordinal: 1, conceptId: null, concept: null },
      { id: 'chp_x2', title: 'فصل عادي', startSec: 240, endSec: 720, ordinal: 2, conceptId: null, concept: null },
    ],
    checkpoints: [{
      id: 'ckp_x1', triggerSec: 300,
      question: LONG(180),
      options: [LONG(140), LONG(60), 'خيار قصير', 'خيار آخر'],
      conceptId: null, answers: [],
    }],
  };
  const vttRows = (n, textLen) => {
    let s = 'WEBVTT\n\n';
    for (let i = 0; i < n; i++) {
      const st = i * 4, en = st + 3.5;
      const c = (x) => `00:${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}.000`;
      s += `${c(st)} --> ${c(en)}\n${textLen ? LONG(textLen) : `مقطع التسمية رقم ${i + 1}`}\n\n`;
    }
    return s;
  };
  const withTranscript = { ...longLecture, transcriptUrl: '/api/v1/media/transcript.vtt' };

  const override = (method, path, json, status) => ({ method, path, json: { data: json }, status });

  // helper ctx that also serves a VTT (registered AFTER installMockApi → wins)
  async function breakCtx(vttText, extraDelayMs = 0) {
    const ctx = await browser.newContext({ viewport: VP, locale: 'ar' });
    await mockMod.installMockApi(ctx, {
      sessionUser: apiMod.STUDENT_USER, selectedInstitution: true,
      overrides: [override('GET', '/lectures/:lectureId', withTranscript)],
    });
    if (vttText !== null) {
      await ctx.route('**/media/transcript.vtt', async (route) => {
        if (extraDelayMs) await sleep(extraDelayMs);
        await route.fulfill({ status: 200, contentType: 'text/vtt', body: vttText });
      });
    }
    await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme: 'light' });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
    return ctx;
  }
  const PLAYER = `/student/lectures/${apiMod.LECTURE_ID}`;
  const shot = async (page, file) => { await page.screenshot({ path: `${OUT}/${file}.png`, fullPage: false }); console.log('SHOT', file); };

  // 1) 200-row transcript (desk, light)
  {
    const ctx = await breakCtx(vttRows(200, 0));
    const page = await ctx.newPage();
    await page.goto(BASE + PLAYER, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);
    // open the transcript panel if it is a tab/drawer — click its header if present
    try { await page.locator('text=التفصيل الزمني').first().click({ timeout: 2000 }); } catch {}
    try { await page.locator('[class*="transcript"]').first().scrollIntoViewIfNeeded({ timeout: 2000 }); } catch {}
    await shot(page, 'brk-transcript-200rows');
    await ctx.close();
  }
  // 2) transcript with ONE very long cue (row 5 of 8)
  {
    const ctx = await breakCtx(vttRows(8, 300));
    const page = await ctx.newPage();
    await page.goto(BASE + PLAYER, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);
    await shot(page, 'brk-transcript-longcue');
    await ctx.close();
  }
  // 3) transcript 0 rows (valid VTT, no cues)
  {
    const ctx = await breakCtx('WEBVTT\n\n');
    const page = await ctx.newPage();
    await page.goto(BASE + PLAYER, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);
    await shot(page, 'brk-transcript-0rows');
    await ctx.close();
  }
  // 4) transcript fetch FAILS (404) → panel honest state
  {
    const ctx = await breakCtx(null); // no vtt route → mock serves MP4 bytes to fetch → parse yields 0; also test hard 404
    const page = await ctx.newPage();
    await page.route('**/media/transcript.vtt', (r) => r.fulfill({ status: 404, body: 'nope' }));
    await page.goto(BASE + PLAYER, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);
    await shot(page, 'brk-transcript-404');
    await ctx.close();
  }
  // 5) lecture API ERROR (500) → ErrorState
  {
    const ctx = await browser.newContext({ viewport: VP, locale: 'ar' });
    await mockMod.installMockApi(ctx, {
      sessionUser: apiMod.STUDENT_USER, selectedInstitution: true,
      overrides: [{ method: 'GET', path: '/lectures/:lectureId', json: { error: { code: 'LECTURE_LOAD_FAILED', message: 'تعذر تحميل المحاضرة' } }, status: 500 }],
    });
    await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme: 'light' });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
    const page = await ctx.newPage();
    await page.goto(BASE + PLAYER, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3500);
    await shot(page, 'brk-lecture-500');
    await ctx.close();
  }
  // 6) SLOW network — 6s lecture response, shot the skeleton at 2.5s
  {
    const ctx = await browser.newContext({ viewport: VP, locale: 'ar' });
    await mockMod.installMockApi(ctx, { sessionUser: apiMod.STUDENT_USER, selectedInstitution: true });
    await ctx.route('**/api/v1/lectures/**', async (route) => { await sleep(6000); await route.fallback(); });
    await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme: 'light' });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
    const page = await ctx.newPage();
    await page.goto(BASE + PLAYER, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(2500);
    await shot(page, 'brk-slow-network-loading');
    await sleep(6000);
    await shot(page, 'brk-slow-network-after');
    await ctx.close();
  }
  // 7) checkpoint modal — LONG strings + WRONG answer + answer API failure
  {
    const ctx = await breakCtx(vttRows(8, 0));
    const page = await ctx.newPage();
    await page.goto(BASE + PLAYER, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);
    // force the video playhead past the checkpoint trigger (300s)
    await page.evaluate(() => {
      const v = document.querySelector('video');
      if (v) { v.currentTime = 305; v.dispatchEvent(new Event('timeupdate')); }
    });
    await sleep(1500);
    await shot(page, 'brk-checkpoint-long');
    // pick the FIRST (long) option → mock answers correct:true
    try {
      await page.locator('[role="dialog"] button, [class*="checkpoint"] button, [class*="modal"] button')
        .filter({ hasText: /هذا نصٌّ عربيٌّ طويل|خيار قصير/ }).first().click({ timeout: 3000 });
      await sleep(1200);
      await shot(page, 'brk-checkpoint-answered');
    } catch (e) { console.log('checkpoint click fail:', String(e).slice(0, 100)); }
    await ctx.close();
  }
  // 8) checkpoint answer API FAILS (500) → retry state
  {
    const ctx = await browser.newContext({ viewport: VP, locale: 'ar' });
    await mockMod.installMockApi(ctx, {
      sessionUser: apiMod.STUDENT_USER, selectedInstitution: true,
      overrides: [
        override('GET', '/lectures/:lectureId', withTranscript),
        { method: 'POST', path: '/lectures/:lectureId/checkpoints/:checkpointId/answer', json: { error: { code: 'NETWORK', message: 'فشل الاتصال' } }, status: 500 },
      ],
    });
    await ctx.route('**/media/transcript.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/vtt', body: vttRows(8, 0) }));
    await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme: 'light' });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
    const page = await ctx.newPage();
    await page.goto(BASE + PLAYER, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);
    await page.evaluate(() => {
      const v = document.querySelector('video');
      if (v) { v.currentTime = 305; v.dispatchEvent(new Event('timeupdate')); }
    });
    await sleep(1500);
    try {
      await page.locator('button').filter({ hasText: /خيار قصير/ }).first().click({ timeout: 3000 });
      await sleep(1500);
    } catch (e) { console.log('checkpoint click fail:', String(e).slice(0, 100)); }
    await shot(page, 'brk-checkpoint-api-fail');
    await ctx.close();
  }
  // 9) 200% text zoom on the player
  {
    const ctx = await breakCtx(vttRows(20, 0));
    const page = await ctx.newPage();
    await page.goto(BASE + PLAYER, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await sleep(1500);
    await shot(page, 'brk-zoom200-player');
    await ctx.close();
  }
  // 10) 200% zoom on course detail
  {
    const ctx = await newCtx(browser, { viewport: VP, theme: 'light' });
    const page = await ctx.newPage();
    await page.goto(BASE + `/student/courses/${apiMod.OFFERING_ID}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await sleep(1500);
    await shot(page, 'brk-zoom200-course-detail');
    await ctx.close();
  }
  // 11) course detail with long strings (title/description/chapters)
  {
    const ctx = await browser.newContext({ viewport: VP, locale: 'ar' });
    const longOffering = {
      ...apiMod.OFFERING_FULL,
      course: { ...(apiMod.OFFERING_FULL.course ?? {}), name: LONG(140), code: 'CS-201-LONG-CODE-TEST' },
      description: LONG(260),
    };
    await mockMod.installMockApi(ctx, {
      sessionUser: apiMod.STUDENT_USER, selectedInstitution: true,
      overrides: [
        override('GET', `/offerings/${apiMod.OFFERING_ID}/full`, longOffering),
        override('GET', `/offerings/${apiMod.OFFERING_ID}/lectures`, [
          { ...apiMod.OFFERING_LECTURES[0], title: LONG(130) },
          ...apiMod.OFFERING_LECTURES.slice(1),
        ]),
      ],
    });
    await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme: 'light' });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
    const page = await ctx.newPage();
    await page.goto(BASE + `/student/courses/${apiMod.OFFERING_ID}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);
    await shot(page, 'brk-course-long-strings');
    await ctx.close();
  }
}

writeFileSync(`${ROOT}/manifest-${MODE}.json`, JSON.stringify(manifest, null, 2));
await browser.close();
console.log('DONE', MODE);
