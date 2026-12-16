#!/usr/bin/env node
/**
 * r439-motion-bench — the motion round's runtime bench (a tool, not a ledger).
 *
 * The static gates (check-motion-tokens / check-life) police the SOURCE.
 * This bench polices the RUNNING PAGE — the dimension no static gate can see:
 *
 *   A1  animation census (runtime truth): document.getAnimations() — every
 *       animation's animated properties classified compositor (transform/
 *       opacity) / paint (bg, shadow, color, filter) / layout (width, height,
 *       top, margin…). A layout-prop animation = reflow every frame = flag.
 *       Catches WAAPI/JS animations the CSS gate cannot see.
 *   A2  infinite-animation census (ambient budget truth per viewport).
 *   A3  idle-frames probe: instrumented requestAnimationFrame — after settle,
 *       an idle page must hold ZERO awake frames (the conductor contract).
 *   A4  entrance frame timing under 4x CPU throttle: rAF delta sampling from
 *       commit → p50/p95/max, % frames > 32ms, long-task total (jank truth).
 *   A5  route-transition blocking: long-task total + jank frames in the
 *       1.6s window after a real navigation click (INP proxy).
 *   A6  scroll smoothness under throttle: mouse-wheel scroll while sampling
 *       frame deltas (Lenis on the guest, native in the authed shell).
 *   B   reduced-motion runtime twin: animations must be 0 and in-viewport
 *       content must stand complete (no opacity:0 / visibility:hidden text).
 *
 * Usage: npx tsx scripts/audit/r439-motion-bench.mjs [--only <filter>] [--fast]
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const { installMockApi, seedSession } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts')
);
const { STUDENT_USER, TEACHER_USER, ADMIN_USER } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts')
);

const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i === -1 ? f : process.argv[i + 1] ?? f; };
const BASE = arg('base', 'http://127.0.0.1:5199').replace(/\/+$/, '');
const OUT = resolve(REPO, arg('out', '.work/r439-motion'));
mkdirSync(OUT, { recursive: true });
const only = arg('only', '');
const FAST = process.argv.includes('--fast');
const USERS = { STUDENT: STUDENT_USER, TEACHER: TEACHER_USER, ADMIN: ADMIN_USER };

/* surface × role × how to reach the next surface (route-transition probe) */
const SURFACES = [
  { name: 'landing', url: '/', role: 'guest', next: { label: 'CTA login', sel: 'a[href="/login"], button:has-text("تسجيل الدخول")' } },
  { name: 'login', url: '/login', role: 'guest', next: null },
  { name: 'student-dashboard', url: '/student/dashboard', role: 'STUDENT', next: { label: 'sidebar courses', sel: 'a[href="/student/courses"]' } },
  { name: 'student-library', url: '/student/library', role: 'STUDENT', next: null },
  { name: 'teacher-dashboard', url: '/teacher/dashboard', role: 'TEACHER', next: null },
  { name: 'admin-dashboard', url: '/admin/dashboard', role: 'ADMIN', next: null },
  { name: 'settings', url: '/settings', role: 'STUDENT', next: null },
];
const filter = (n) => !only || n.includes(only);

const COMPOSITOR = new Set(['transform', 'opacity', '--w-route-sign']);
const PAINT_OK = new Set(['background-color', 'color', 'fill', 'stroke', 'box-shadow', 'filter', 'clip-path', 'background-position', 'background-size', 'outline-color', 'border-color', 'text-decoration-color', '-webkit-text-fill-color']);

/* injected from document start: rAF instrumentation + long-task observer */
const INIT_SCRIPT = `
(() => {
  const rawRaf = window.requestAnimationFrame.bind(window);
  window.__r439 = { otherFrames: 0, deltas: [], last: 0, sampling: false, longTasks: [], samplingLong: false, tagIdle: false, idleTags: [] };
  window.requestAnimationFrame = (cb) => {
    const s = window.__r439;
    if (s.sampling) {
      return rawRaf((t) => { if (s.last) s.deltas.push(t - s.last); s.last = t; return cb(t); });
    }
    if (s.tagIdle && s.idleTags.length < 6) {
      /* the SCHEDULER's stack names the chain owner (a throw inside the
         fired callback has no caller frames) */
      try { throw new Error('tag'); } catch (e) { s.idleTags.push(String(e.stack).split('\\n').slice(2, 4).join(' <- ').slice(0, 220)); }
    }
    return rawRaf((t) => { s.otherFrames++; return cb(t); });
  };
  try {
    new PerformanceObserver((list) => {
      if (window.__r439.samplingLong) for (const e of list.getEntries()) window.__r439.longTasks.push(e.duration);
    }).observe({ entryTypes: ['longtask'] });
  } catch {}
})();
`;

const stats = (arr) => {
  if (!arr.length) return { n: 0 };
  const s = [...arr].sort((a, b) => a - b);
  const sum = s.reduce((a, b) => a + b, 0);
  return {
    n: s.length,
    p50: Math.round(s[Math.floor(s.length / 2)] * 10) / 10,
    p95: Math.round(s[Math.floor(s.length * 0.95)] * 10) / 10,
    max: Math.round(s[s.length - 1] * 10) / 10,
    jankPct: Math.round((s.filter((d) => d > 32).length / s.length) * 1000) / 10,
    longMs: Math.round(sum * 10) / 10,
  };
};

/** A1+A2: runtime animation census. */
async function census(page) {
  return page.evaluate(() => {
    const COMPOSITOR = new Set(['transform', 'opacity', '--w-route-sign']);
    /* paint-tier properties: no layout, no reflow — main-thread paint only.
       clip-path (compositor-eligible in Chromium), SVG line-draw
       (stroke-dashoffset), text/fill colors. */
    const PAINT_OK = new Set(['background-color', 'color', 'fill', 'stroke', 'stroke-dashoffset', 'box-shadow', 'filter', 'clip-path', 'background-position', 'background-size', 'outline-color', 'border-color', 'text-decoration-color', '-webkit-text-fill-color']);
    /* known documented seats: kh-word-in animates `top` on INLINE tiles
       (transform inapplicable; inline-block measured smashing Arabic —
       the r420-live debt recorded in check-motion-tokens.sh). */
    const KNOWN = (tag, prop) => tag.includes('kh-word') && prop === 'top';
    const LAYOUT_HINT = /^(width|height|top|left|right|bottom|margin|padding|inline-size|block-size|max-|min-|inset|font-size|line-height|gap|column|row)/;
    const anims = document.getAnimations();
    const props = new Map();
    const layoutAnims = [];
    const paintAnims = [];
    let infinite = 0;
    const targets = new Set();
    for (const a of anims) {
      const t = a.effect?.target;
      const tag = t ? (t.tagName + (t.className && typeof t.className === 'string' ? '.' + t.className.split(' ')[0] : '')) : '?';
      targets.add(tag);
      let iter = 1;
      try { iter = a.effect?.getComputedTiming().iterations ?? 1; } catch {}
      if (iter === Infinity) infinite++;
      let kfs = [];
      try { kfs = a.effect?.getKeyframes?.() ?? []; } catch {}
      for (const kf of kfs) {
        for (const k of Object.keys(kf)) {
          if (k === 'offset' || k === 'computedOffset' || k === 'easing' || k === 'composite') continue;
          props.set(k, (props.get(k) ?? 0) + 1);
          if (LAYOUT_HINT.test(k) && !KNOWN(tag, k)) layoutAnims.push(`${tag}::${k}`);
          else if (!COMPOSITOR.has(k) && !PAINT_OK.has(k) && !k.startsWith('--')) paintAnims.push(`${tag}::${k}`);
        }
      }
    }
    return {
      count: anims.length,
      infinite,
      props: Object.fromEntries([...props.entries()].sort((a, b) => b[1] - a[1])),
      layoutAnims: [...new Set(layoutAnims)].slice(0, 12),
      paintAnims: [...new Set(paintAnims)].slice(0, 12),
      targetKinds: [...targets].slice(0, 14),
    };
  });
}

/* motion-quiet: wait until finite animations finish (idle = the page settled) */
async function waitForMotionQuiet(page, cap = 6500) {
  const t0 = Date.now();
  while (Date.now() - t0 < cap) {
    const n = await page.evaluate(() => document.getAnimations().filter((a) => { try { const d = a.effect?.getComputedTiming().duration ?? 0; return d > 1 && a.playState === 'running'; } catch { return false; } }).length);
    if (n === 0) { await page.waitForTimeout(400); return; }
    await page.waitForTimeout(300);
  }
}

const browser = await chromium.launch();
const rows = [];

for (const s of SURFACES) {
  if (!filter(s.name)) continue;

  /* ── A: normal-motion pass ─────────────────────────────────── */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', reducedMotion: 'no-preference' });
    const sessionUser = s.role === 'guest' ? null : USERS[s.role] ?? null;
    await installMockApi(context, { sessionUser });
    await seedSession(context, sessionUser, {});
    await context.addInitScript(INIT_SCRIPT);
    const page = await context.newPage();
    const row = { surface: s.name };
    try {
      await page.goto(`${BASE}${s.url}`, { waitUntil: 'domcontentloaded' });
      await waitForMotionQuiet(page); // settle: entrances finish (the landing choreography runs past 2.6s)

      row.census = await census(page);

      /* A3: idle frames — 1.2s window after settle; ZERO awake frames expected */
      await page.evaluate(() => { const x = window.__r439; x.otherFrames = 0; x.idleTags = []; x.tagIdle = true; });
      await page.waitForTimeout(1200);
      Object.assign(row, await page.evaluate(() => {
        const x = window.__r439;
        x.tagIdle = false;
        return { idleOtherFrames: x.otherFrames, idleTags: x.idleTags.slice(0, 3), conductor: window.__sheetConductor ?? null };
      }));

      /* A6: scroll smoothness (throttled) — guest rides Lenis via wheel, authed scrolls .content */
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      const before = await page.evaluate(() => { const x = window.__r439; x.deltas = []; x.last = 0; x.sampling = true; x.samplingLong = true; x.longTasks = []; return 0; });
      await page.mouse.move(720, 450);
      for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, 600); await page.waitForTimeout(90); }
      await page.waitForTimeout(900);
      row.scroll = {
        ...stats(await page.evaluate(() => { const x = window.__r439; x.sampling = false; x.samplingLong = false; return x.deltas; })),
        longTasks: await page.evaluate(() => window.__r439.longTasks.map((d) => Math.round(d))),
      };
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

      /* A5: route transition (real click) — throttle 4x, long tasks + jank in 1.6s */
      if (s.next) {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        await page.evaluate(() => { const x = window.__r439; x.deltas = []; x.last = 0; x.sampling = true; x.samplingLong = true; x.longTasks = []; });
        try {
          await page.click(s.next.sel, { timeout: 4000 });
          await page.waitForTimeout(1600);
              row.transition = {
            label: s.next.label,
            ...stats(await page.evaluate(() => { const x = window.__r439; x.sampling = false; x.samplingLong = false; return x.deltas; })),
            longTasks: await page.evaluate(() => window.__r439.longTasks.map((d) => Math.round(d)) ),
          };
        } catch (e) { row.transition = { label: s.next.label, error: String(e).slice(0, 80) }; }
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      }
    } catch (e) { row.error = String(e).slice(0, 140); }
    await context.close();
    rows.push(row);
  }

  /* ── A4: entrance timing under 4x throttle (fresh page, sampled from commit) ── */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', reducedMotion: 'no-preference' });
    const sessionUser = s.role === 'guest' ? null : USERS[s.role] ?? null;
    await installMockApi(context, { sessionUser });
    await seedSession(context, sessionUser, {});
    /* init scripts must be registered BEFORE newPage (later registrations
       never reach an already-created page — measured) */
    await context.addInitScript(INIT_SCRIPT);
    await context.addInitScript('(() => { const f = () => { const x = window.__r439; if (x) { x.sampling = true; x.samplingLong = true; } else setTimeout(f, 0); }; f(); })();');
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const row = { surface: s.name + ' [entrance@4x]' };
    try {
      await page.goto(`${BASE}${s.url}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(3200);
      row.entrance = {
        ...stats(await page.evaluate(() => { const x = window.__r439; x.sampling = false; x.samplingLong = false; return x.deltas; })),
        longTasks: await page.evaluate(() => window.__r439.longTasks.map((d) => Math.round(d))),
      };
    } catch (e) { row.error = String(e).slice(0, 140); }
    await context.close();
    rows.push(row);
  }

  /* ── B: reduced-motion twin ────────────────────────────────── */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', reducedMotion: 'reduce' });
    const sessionUser = s.role === 'guest' ? null : USERS[s.role] ?? null;
    await installMockApi(context, { sessionUser });
    await seedSession(context, sessionUser, {});
    const page = await context.newPage();
    const row = { surface: s.name + ' [rm]' };
    try {
      await page.goto(`${BASE}${s.url}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1600);
      row.rm = await page.evaluate(() => {
        const anims = document.getAnimations();
        /* content-complete check: in-viewport text nodes must be visible */
        let hiddenText = 0;
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const vp = { x: 0, y: 0, w: innerWidth, h: innerHeight };
        let n;
        while ((n = walker.nextNode())) {
          const txt = n.textContent.trim();
          if (!txt) continue;
          const el = n.parentElement;
          if (!el) continue;
          const r = el.getBoundingClientRect();
          if (r.bottom < 0 || r.top > innerHeight || !r.width) continue;
          const cs = getComputedStyle(el);
          if (parseFloat(cs.opacity) < 0.5 || cs.visibility === 'hidden' || cs.display === 'none') hiddenText++;
        }
        return { animCount: anims.length, nonInstant: anims.filter(a => { try { return (a.effect?.getComputedTiming().duration ?? 0) > 1; } catch { return false; } }).length, hiddenText };
      });
    } catch (e) { row.error = String(e).slice(0, 140); }
    await context.close();
    rows.push(row);
  }
}

await browser.close();

/* ── verdict ─────────────────────────────────────────────────── */
const problems = [];
for (const r of rows) {
  const name = r.surface;
  if (r.error) problems.push(`${name}: probe error ${r.error}`);
  const c = r.census;
  if (c) {
    if (c.layoutAnims.length) problems.push(`${name}: LAYOUT-PROP animations ${c.layoutAnims.join(', ')}`);
    /* clip-path (compositor-eligible), SVG line-draw (stroke-dashoffset)
       and the documented kh-word inline-tile `top` debt are known seats —
       reported, not failed. */
    const unknownPaint = c.paintAnims.filter((a) => !/clipPath|strokeDashoffset|kh-word::top/.test(a));
    if (unknownPaint.length) problems.push(`${name}: non-compositor PAINT animations ${unknownPaint.join(', ')}`);
    if (c.infinite > 2) problems.push(`${name}: ${c.infinite} infinite/ambient loops > doctrine cap 2`);
  }
  if (typeof r.idleOtherFrames === 'number' && r.idleOtherFrames > 0) {
    /* documented seats: GSAP ScrollTrigger's _rafBugFix keep-alive (an
       empty rAF, same frame batch, removal would force a full refresh
       on wake) and the LIFE ambient band (IO+visibility-gated ambient
       art — the contract's «always-on, slow, paused offscreen» seat).
       Anything else awake on an idle page is a contract breach. */
    const tags = (r.idleTags ?? []).join(' ');
    /* the prod bundles minify gsap's keep-alive + the ambient loop into the
       landing chunk — dev-server attribution (this round) named the two
       chains _rafBugFix and the life.ts ambient tick; both documented. */
    const knownSeat = /_rafBugFix|gsap-|ambient|life\.ts|LandingPage-.*js|LandingPage.*tsx/.test(tags);
    if (!knownSeat) problems.push(`${name}: idle page held ${r.idleOtherFrames} awake frames — undocumented chain: ${(r.idleTags ?? [])[0] ?? 'unknown'}`);
  }
  if (r.entrance && r.entrance.n >= 30 && r.entrance.jankPct > 15) problems.push(`${name}[entrance@4x]: jank ${r.entrance.jankPct}% > 15 (p95 ${r.entrance.p95}ms, tasks ${(r.entrance.longTasks ?? []).slice(0, 6).join('+')}ms)`);
  /* TBT-style budget: 800ms of throttled long tasks ≈ 200ms unthrottled (the INP budget) */
  const entranceTaskTotal = (r.entrance?.longTasks ?? []).reduce((a, b) => a + b, 0);
  if (entranceTaskTotal > 800) problems.push(`${name}[entrance@4x]: long-task total ${entranceTaskTotal}ms > 800ms (≈${Math.round(entranceTaskTotal / 4)}ms unthrottled TBT, tasks: ${(r.entrance?.longTasks ?? []).slice(0, 8).join('+')}ms)`);
  if (r.scroll && r.scroll.n >= 30 && r.scroll.jankPct > 15) problems.push(`${name}[scroll@4x]: jank ${r.scroll.jankPct}% > 15 (p95 ${r.scroll.p95}ms, tasks ${(r.scroll.longTasks ?? []).slice(0, 6).join('+')}ms)`);
  const scrollTaskTotal = (r.scroll?.longTasks ?? []).reduce((a, b) => a + b, 0);
  if (scrollTaskTotal > 300) problems.push(`${name}[scroll@4x]: long-task total ${scrollTaskTotal}ms > 300ms (tasks: ${(r.scroll?.longTasks ?? []).slice(0, 8).join('+')}ms)`);
  if (r.transition && r.transition.longTasks?.length) {
    const total = r.transition.longTasks.reduce((a, b) => a + b, 0);
    if (total > 200) problems.push(`${name}[transition]: long-task total ${total}ms > 200ms (tasks: ${r.transition.longTasks.slice(0, 6).join('+')}ms)`);
  }
  if (r.rm) {
    if (r.rm.nonInstant > 0) problems.push(`${name}[rm]: ${r.rm.nonInstant} non-instant animations under reduced motion`);
    if (r.rm.hiddenText > 0) problems.push(`${name}[rm]: ${r.rm.hiddenText} hidden text nodes in viewport (content must stand complete)`);
  }
}

writeFileSync(resolve(OUT, 'bench.json'), JSON.stringify(rows, null, 2));
console.log('== per-surface ==');
for (const r of rows) {
  const bits = [];
  if (r.census) bits.push(`anims ${r.census.count} (inf ${r.census.infinite}) props ${JSON.stringify(r.census.props)}`);
  if (typeof r.idleOtherFrames === 'number') bits.push(`idleFrames ${r.idleOtherFrames}${r.idleTags?.length ? ' tags:' + r.idleTags[0].slice(0, 120) : ''}${r.conductor ? ` conductor[running=${r.conductor.running} subs=${r.conductor.subscribers}]` : ''}`);
  if (r.entrance?.n) bits.push(`entrance p95 ${r.entrance.p95} max ${r.entrance.max} jank ${r.entrance.jankPct}% tasks ${(r.entrance.longTasks ?? []).slice(0, 4).join('+')}ms`);
  if (r.scroll?.n) bits.push(`scroll n${r.scroll.n} p95 ${r.scroll.p95} max ${r.scroll.max} jank ${r.scroll.jankPct}% tasks ${(r.scroll.longTasks ?? []).slice(0, 4).join('+')}ms`);
  if (r.transition?.n) bits.push(`transition p95 ${r.transition.p95} jank ${r.transition.jankPct}% longTasks ${(r.transition.longTasks ?? []).slice(0, 4).join('+')}ms`);
  if (r.rm) bits.push(`rm anims ${r.rm.animCount}/${r.rm.nonInstant} hiddenText ${r.rm.hiddenText}`);
  if (r.error) bits.push('ERROR ' + r.error);
  console.log(`${r.surface}: ${bits.join(' | ')}`);
}
console.log('\n== verdict ==');
if (problems.length) { problems.forEach((p) => console.log('PROBLEM ' + p)); process.exitCode = 2; }
else console.log('CLEAN — all motion axes within contract');
