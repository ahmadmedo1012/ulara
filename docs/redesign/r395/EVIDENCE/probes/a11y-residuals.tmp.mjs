/* r395-A a11y residuals R1–R4 on the student learning-loop surfaces.
   Routes: course-detail + lecture-player; desk 1440 + phone 390; light+dark.
   R1 skip-link focused-visible capture + contrast vs the topbar ground.
   R2 sticky-bar tab walk — every stop checked for occlusion under fixed bars.
   R3 checkpoint modal «تخطّي» hit area.
   R4 muted meta «أُجيب عن …» computed contrast. */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = 'http://127.0.0.1:5312';
const OUT = '/home/rh2011/wt/r395-A/docs/redesign/r395/EVIDENCE/student/a11y-residuals';
mkdirSync(OUT, { recursive: true });
const mockMod = await import('/tmp/r395-reviews/fixtures-bundle.mjs');
const apiMod = await import('/tmp/r395-reviews/api-fixtures-bundle.mjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const COURSE = `/student/courses/${apiMod.COURSE_ID}`;
const PLAYER = `/student/lectures/${apiMod.LECTURE_ID}`;

const browser = await chromium.launch();

function parseColor(c) {
  let m = c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:[\/, ]+([\d.]+))?\)/);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  m = c.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)/);
  if (m) return { r: Math.round(+m[1] * 255), g: Math.round(+m[2] * 255), b: Math.round(+m[3] * 255), a: m[4] === undefined ? 1 : +m[4] };
  return null;
}
function lum(c) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
}
function blend(top, over) {
  const a = top.a + over.a * (1 - top.a);
  return { r: (top.r * top.a + over.r * over.a * (1 - top.a)) / a, g: (top.g * top.a + over.g * over.a * (1 - top.a)) / a, b: (top.b * top.a + over.b * over.a * (1 - top.a)) / a, a };
}
function ratio(a, b) {
  const l1 = lum(a), l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

async function boot(theme, viewport, route) {
  const ctx = await browser.newContext({ viewport, locale: 'ar', colorScheme: theme });
  await mockMod.installMockApi(ctx, { sessionUser: apiMod.STUDENT_USER, selectedInstitution: true });
  await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
  const page = await ctx.newPage();
  await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(2600); // settled
  return { ctx, page };
}

// R2 helper: check whether the focused element is occluded by a fixed bar
const occlusionCheck = `(() => {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return { el: (el.getAttribute('aria-label')||el.textContent||'').slice(0,40), empty: true };
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  // probe several points across the element
  const pts = [[0.5,0.5],[0.2,0.5],[0.8,0.5],[0.5,0.25],[0.5,0.75]];
  let covered = 0, byWho = null;
  for (const [px, py] of pts) {
    const x = r.left + r.width * px, y = r.top + r.height * py;
    const top = document.elementFromPoint(x, y);
    if (top && !el.contains(top) && top !== el && !top.contains(el)) { covered++; byWho = byWho || top; }
  }
  const obscured = covered >= 3;
  let bar = null;
  if (obscured && byWho) {
    let n = byWho;
    while (n) { const s = getComputedStyle(n); if (s.position === 'fixed' || s.position === 'sticky') { bar = n.className && String(n.className).slice(0,60) || n.tagName; break; } n = n.parentElement; }
  }
  return { el: (el.getAttribute('aria-label')||el.textContent||el.tagName).trim().slice(0,48), rect: { t: Math.round(r.top), b: Math.round(r.bottom) }, obscured, covered, bar };
})()`;

const results = {};

async function tabWalk(page, label, maxSteps = 120) {
  await page.keyboard.press('Escape');
  // walk from the top
  await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });
  const stops = [];
  for (let i = 0; i < maxSteps; i++) {
    await page.keyboard.press('Tab');
    await sleep(60);
    const stop = await page.evaluate(occlusionCheck);
    if (!stop) break;
    // loop detection: document.activeElement back at body after wrap
    stops.push({ i, ...stop });
    if (stop.el && stop.el.length && stops.filter(s => s.el === stop.el).length > 2) break;
  }
  const obscured = stops.filter(s => s.obscured);
  results[label] = { stops: stops.length, obscuredCount: obscured.length, obscured };
  return obscured;
}

async function skipLinkCheck(page, theme, label) {
  const r = await page.evaluate(`(() => {
    const a = document.querySelector('a.skip-link');
    if (!a) return { missing: true };
    a.focus();
    const cs = getComputedStyle(a);
    // walk up for the effective ground under the pill (topbar area)
    const pill = a.getBoundingClientRect();
    let ground = null, n = document.elementFromPoint(pill.left + pill.width / 2, pill.top + pill.height / 2);
    // after focus transform the pill is ON the point; the topbar ground behind it:
    const topbar = document.querySelector('header, .topbar, [class*="topbar"]');
    const tb = topbar ? topbar.getBoundingClientRect() : null;
    return { bg: cs.backgroundColor, color: cs.color, focused: document.activeElement === a, h: pill.height, w: pill.width, topbarFound: !!topbar, topbarBg: topbar ? getComputedStyle(topbar).backgroundColor : null, tbH: tb ? Math.round(tb.height) : null };
  })()`);
  if (r.missing) { results[label + '-R1'] = { missing: true }; return; }
  const bg = parseColor(r.bg), fg = parseColor(r.color);
  const tb = parseColor(r.topbarBg);
  const out = { focused: r.focused, pill: { w: Math.round(r.w), h: Math.round(r.h) }, bg: r.bg, fg: r.color, fgVsPill: bg && fg ? +ratio(fg, bg).toFixed(2) : null, topbarBg: r.topbarBg, pillVsTopbar: bg && tb ? +ratio(bg, tb).toFixed(2) : null };
  results[label + '-R1'] = out;
  await page.screenshot({ path: `${OUT}/R1-skiplink-${label}.png`, clip: { x: 0, y: 0, width: viewportW, height: 120 } });
}

let viewportW;
for (const theme of ['light', 'dark']) {
  for (const [vpName, viewport] of [['desk', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    viewportW = viewport.width;
    for (const [routeName, route] of [['course-detail', COURSE], ['lecture-player', PLAYER]]) {
      const label = `${routeName}-${vpName}-${theme}`;
      console.log('== ' + label);
      const { ctx, page } = await boot(theme, viewport, route);
      await skipLinkCheck(page, theme, label);
      await tabWalk(page, label);
      // R3+R4 only on player — use the triggerSec-0 checkpoint lecture so the modal opens on load
      if (routeName === 'lecture-player') {
        const page2 = await ctx.newPage();
        await page2.setViewportSize(viewport);
        await ctx.route('**/api/v1/lectures/' + apiMod.CHECKPOINT_LECTURE_ID, (r) =>
          r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: apiMod.CHECKPOINT_LECTURE }) }));
        await page2.goto(BASE + `/student/lectures/${apiMod.CHECKPOINT_LECTURE_ID}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await sleep(2600);
        const page = page2;
        const modal = page.locator('[role="dialog"]');
        if (await modal.count()) {
          const skipBtn = modal.getByRole('button', { name: 'تخطّي' });
          const box = await skipBtn.boundingBox();
          const R3 = box ? { w: Math.round(box.width), h: Math.round(box.height), area44: box.height >= 44 && box.width >= 44 } : { missing: true };
          results[label + '-R3'] = R3;
          // R4: muted meta line (behind the modal — measure in DOM)
          const R4raw = await page.evaluate(() => {
            const note = document.querySelector('.lecture-progress-note');
            if (!note) return { missing: true };
            const cs = getComputedStyle(note);
            const grounds = [];
            let n = note;
            while (n && n !== document.documentElement) { grounds.push(getComputedStyle(n).backgroundColor); n = n.parentElement; }
            grounds.push(getComputedStyle(document.documentElement).backgroundColor);
            return { color: cs.color, fontSize: cs.fontSize, grounds };
          });
          if (!R4raw.missing) {
            let fg = parseColor(R4raw.color);
            let ground = parseColor(R4raw.grounds[R4raw.grounds.length - 1]);
            for (let gi = R4raw.grounds.length - 2; gi >= 0; gi--) {
              const c = parseColor(R4raw.grounds[gi]);
              if (c && c.a > 0) ground = c.a < 1 ? blend(c, ground) : c;
            }
            const effFg = fg.a < 1 ? blend(fg, ground) : fg;
            results[label + '-R4'] = { color: R4raw.color, fontSize: R4raw.fontSize, ground: R4raw.grounds.filter(g => g && !g.startsWith('rgba(0, 0, 0, 0)')).slice(-1)[0], contrast: +ratio(effFg, ground).toFixed(2) };
          } else results[label + '-R4'] = { missing: true };
        } else {
          results[label + '-R3'] = { modal: 'did-not-open' };
        }
      }
      await ctx.close();
    }
  }
}

writeFileSync(`${OUT}/a11y-residuals.json`, JSON.stringify(results, null, 1));
console.log(JSON.stringify(Object.fromEntries(Object.entries(results).map(([k, v]) => [k, { stops: v.stops, obscuredCount: v.obscuredCount, R1: v.fgVsPill, R3: v.area44, R4: v.contrast }])), null, 1));
await browser.close();
