#!/usr/bin/env node
/**
 * scroll-probe — measure how a page scrolls (a tool, not a ledger).
 *
 * Sends REAL wheel (or touch) input, samples scroll position every animation
 * frame and reports the feel as numbers:
 *
 *   - scroll distance, settle time after the last input, overshoot
 *     (furthest point minus final resting point), back-travel,
 *   - frame deltas during the scroll (p50 / p95 / max / frames > 34 ms)
 *     under an optional CPU throttle,
 *   - pin stability: for every sticky seat it derives the seat's own pin
 *     range from its track, then scrolls to the start / middle / end of that
 *     range and to just before / just after it, and checks the seat sits
 *     exactly at its stick line while pinned and is free outside. The same
 *     check runs after each resize and again after restoring the original
 *     size (an unchanged size must reproduce the baseline pin range). A pin
 *     that jumps on refresh shows up as a failed check, in px.
 *
 * Usage (from the repo root):
 *   npx tsx scripts/audit/scroll-probe.mjs --url / --scrolls 8
 *   npx tsx scripts/audit/scroll-probe.mjs --url https://linear.app/ \
 *       --viewport 390x844 --touch --out .work/scroll-probe/linear-390.json
 *   npx tsx scripts/audit/scroll-probe.mjs --url / --throttle 4 \
 *       --resize 1440x900,390x844,844x390
 *
 * Flags:
 *   --url        route (mock API + base) or absolute URL         (default /)
 *   --base       app origin                        (default http://127.0.0.1:5318)
 *   --role       guest|STUDENT|TEACHER|ADMIN|QUALITY|OWNER        (default guest)
 *   --viewport   WxH                                              (default 1440x900)
 *   --theme      light|dark                                       (default light)
 *   --engine     chromium|webkit|firefox                         (default chromium)
 *   --scrolls    wheel steps                                      (default 12)
 *   --step       wheel delta px per step                          (default 600)
 *   --gap        ms between wheel steps                           (default 90)
 *   --wait       ms to wait after the last wheel for settle       (default 900)
 *   --throttle   CPU throttling rate                              (default 1)
 *   --touch      use touch gestures (CDP synthesizeScrollGesture) instead of wheel
 *   --pin        comma-separated sticky seats to check   (default: auto-detected sticky seats)
 *   --resize     comma-separated WxH list for the pin pass (default: none)
 *   --pin-tolerance  allowed pin offset in px                     (default 2)
 *   --rm         open with prefers-reduced-motion: reduce
 *   --out        write the full JSON report to this path
 *
 * Exit code 1 when a hard law breaks: horizontal overflow at the opened
 * width, a pin check failure, or a frame-delta p95 above 34 ms under throttle.
 */
import { chromium, webkit, firefox } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const USERS = {};
let installMockApi;
let seedSession;
let fixtures;

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  return process.argv[i + 1] ?? fallback;
};
const flag = (name) => process.argv.includes(`--${name}`);

const BASE = arg('base', 'http://127.0.0.1:5318').replace(/\/+$/, '');
const PATH_OR_URL = arg('url', '/');
const ABS = /^https?:\/\//.test(PATH_OR_URL);
const TARGET = ABS ? PATH_OR_URL : `${BASE}${PATH_OR_URL}`;
const ROLE = arg('role', 'guest');
const THEME = arg('theme', 'light');
const ENGINE = arg('engine', 'chromium');
const [VW, VH] = arg('viewport', '1440x900').split('x').map(Number);
const SCROLLS = Number(arg('scrolls', 12));
const STEP = Number(arg('step', 600));
const GAP = Number(arg('gap', 90));
const WAIT = Number(arg('wait', 900));
const THROTTLE = Number(arg('throttle', 1));
const TOUCH = flag('touch');
const RM = flag('rm');
const PIN_SELECTORS = arg('pin', '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const RESIZES = arg('resize', '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const PIN_TOL = Number(arg('pin-tolerance', 2));
const OUT = arg('out', '');

if (!ABS) {
  const mock = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts'));
  installMockApi = mock.installMockApi;
  seedSession = mock.seedSession;
  fixtures = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts'));
  Object.assign(USERS, {
    STUDENT: fixtures.STUDENT_USER,
    TEACHER: fixtures.TEACHER_USER,
    ADMIN: fixtures.ADMIN_USER,
    QUALITY: fixtures.QUALITY_USER,
    OWNER: fixtures.OWNER_USER,
  });
}

const engines = { chromium, webkit, firefox };
const launcher = engines[ENGINE];
if (!launcher) {
  console.error(`unknown engine: ${ENGINE}`);
  process.exit(2);
}

const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

const INIT = `
(() => {
  const s = (window.__scrollProbe = { samples: [], sampling: false, longTasks: [], longOn: false,
    rafTimes: [], lastRaf: 0 });
  const rawRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => rawRaf((t) => {
    if (s.sampling) {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      s.samples.push({ t: Math.round(t), y: Math.round(y * 10) / 10 });
      if (t !== s.lastRaf) {
        if (s.lastRaf) s.rafTimes.push(Math.round((t - s.lastRaf) * 10) / 10);
        s.lastRaf = t;
      }
    }
    return cb(t);
  });
  try {
    new PerformanceObserver((list) => {
      if (s.longOn) for (const e of list.getEntries()) s.longTasks.push(Math.round(e.duration));
    }).observe({ entryTypes: ['longtask'] });
  } catch {}
})();
`;

function deltas(rafTimes) {
  if (!rafTimes.length) return { n: 0 };
  const s = [...rafTimes].sort((a, b) => a - b);
  const at = (q) => s[Math.min(s.length - 1, Math.floor(s.length * q))];
  return {
    n: s.length,
    p50: round(at(0.5)),
    p95: round(at(0.95)),
    max: round(s[s.length - 1]),
    over34: s.filter((d) => d > 34).length,
  };
}

function analyse(samples) {
  if (!samples.length) return null;
  const y0 = samples[0].y;
  const yEnd = samples[samples.length - 1].y;
  const maxY = Math.max(...samples.map((p) => p.y));
  const minY = Math.min(...samples.map((p) => p.y));
  /* settle: first sample after which y stays within 1 px of yEnd */
  let settleT = samples[samples.length - 1].t;
  for (let i = samples.length - 1; i >= 0; i--) {
    if (Math.abs(samples[i].y - yEnd) > 1) {
      settleT = samples[i + 1]?.t ?? settleT;
      break;
    }
    if (i === 0) settleT = samples[0].t;
  }
  const backward = samples.reduce((acc, p, i) => (i ? acc + Math.max(0, samples[i - 1].y - p.y) : 0), 0);
  return {
    from: y0,
    to: yEnd,
    distance: round(yEnd - y0),
    peak: maxY,
    trough: minY,
    overshootPx: round(Math.max(0, maxY - yEnd)),
    backTravelPx: round(backward),
    settleMsFromStart: Math.round(settleT - samples[0].t),
    samples: samples.length,
  };
}

async function scrollOnce(page, cdp) {
  await page.evaluate(() => {
    const s = window.__scrollProbe;
    s.samples = [];
    s.rafTimes = [];
    s.lastRaf = 0;
    s.longTasks = [];
    s.sampling = true;
    s.longOn = true;
  });
  const start = Date.now();
  if (TOUCH) {
    for (let i = 0; i < SCROLLS; i++) {
      try {
        await cdp.send('Input.synthesizeScrollGesture', {
          x: Math.round(VW * 0.5),
          y: Math.round(VH * 0.7),
          yDistance: -STEP,
          speed: 1400,
          gestureSourceType: 'touch',
          repeatCount: 1,
        });
      } catch {
        /* non-chromium: fall back to wheel */
        await page.mouse.wheel(0, STEP);
      }
      await page.waitForTimeout(GAP);
    }
  } else {
    await page.mouse.move(Math.round(VW * 0.5), Math.round(VH * 0.5));
    for (let i = 0; i < SCROLLS; i++) {
      await page.mouse.wheel(0, STEP);
      await page.waitForTimeout(GAP);
    }
  }
  const inputMs = Date.now() - start;
  await page.waitForTimeout(WAIT);
  const { samples, rafTimes, longTasks } = await page.evaluate(() => {
    const s = window.__scrollProbe;
    s.sampling = false;
    s.longOn = false;
    return { samples: s.samples, rafTimes: s.rafTimes, longTasks: s.longTasks };
  });
  return { inputMs, position: analyse(samples), frames: deltas(rafTimes), longTasks };
}

/* pin stability: scan the whole document in coarse steps and find where each
   sticky seat actually sticks (rect.top == its computed `top`), then refine
   both boundaries. A pin is coherent when the stuck samples form ONE
   contiguous run; a seat that sticks, frees, then sticks again (a refresh
   jump), or whose pin range changes after returning to the same size, is a
   failure. */
async function checkPins(page, selectors) {
  return page.evaluate(
    ({ selectors, tolerance }) => {
      const results = [];
      const prevY = window.scrollY;
      const maxScroll = () => Math.max(document.documentElement.scrollHeight - window.innerHeight, 0);
      const scrollTo = (y) => window.scrollTo(0, Math.max(0, Math.min(Math.round(y), maxScroll())));
      const topOf = (el) => Math.round(el.getBoundingClientRect().top * 10) / 10;
      for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (!el) {
          results.push({ selector: sel, missing: true });
          continue;
        }
        const cs = getComputedStyle(el);
        const position = cs.position;
        const stickTop = parseFloat(cs.top) || 0;
        const row = {
          selector: sel,
          position,
          stickTop,
          docHeight: document.documentElement.scrollHeight,
          samples: 0,
          stuckSamples: 0,
          scan: [],
          failures: [],
        };
        if (position !== 'sticky' && position !== 'fixed') {
          row.note = 'not sticky/fixed — skipped';
          results.push(row);
          continue;
        }
        const max = maxScroll();
        const step = Math.max(24, Math.round(max / 60));
        const ys = [];
        for (let y = 0; y <= max; y += step) ys.push(y);
        if (ys[ys.length - 1] !== max) ys.push(max);
        const stuckFlags = [];
        for (const y of ys) {
          scrollTo(y);
          const top = topOf(el);
          const stuck = Math.abs(top - stickTop) <= tolerance;
          stuckFlags.push(stuck);
          row.scan.push({ y, top, stuck });
        }
        row.samples = ys.length;
        const stuckIdx = stuckFlags.map((f, i) => (f ? i : -1)).filter((i) => i >= 0);
        row.stuckSamples = stuckIdx.length;
        if (!stuckIdx.length) {
          row.note = 'never pinned at this width';
          results.push(row);
          continue;
        }
        /* contiguity: stuck samples must be one run */
        let runs = 0;
        const gaps = [];
        for (let i = 1; i < stuckFlags.length; i++) {
          if (stuckFlags[i] && !stuckFlags[i - 1]) runs++;
          if (stuckFlags[i] && !stuckFlags[i - 1] && i > stuckIdx[0] && i < stuckIdx[stuckIdx.length - 1]) {
            gaps.push(ys[i]);
          }
        }
        runs++;
        row.runs = runs;
        if (gaps.length) row.failures.push({ label: 'pin-split', runs, gaps: gaps.slice(0, 4) });
        /* refine the pin start / end by binary search inside the step */
        const isStuck = (y) => {
          scrollTo(y);
          return Math.abs(topOf(el) - stickTop) <= tolerance;
        };
        let lo = stuckIdx[0] > 0 ? ys[stuckIdx[0] - 1] : 0;
        let hi = ys[stuckIdx[0]];
        for (let k = 0; k < 10 && hi - lo > 1; k++) {
          const mid = Math.floor((lo + hi) / 2);
          if (isStuck(mid)) hi = mid;
          else lo = mid;
        }
        const pinStart = hi;
        lo = ys[stuckIdx[stuckIdx.length - 1]];
        hi = stuckIdx[stuckIdx.length - 1] < ys.length - 1 ? ys[stuckIdx[stuckIdx.length - 1] + 1] : max;
        for (let k = 0; k < 10 && hi - lo > 1; k++) {
          const mid = Math.floor((lo + hi) / 2);
          if (isStuck(mid)) lo = mid;
          else hi = mid;
        }
        const pinEnd = lo;
        row.pinStart = pinStart;
        row.pinEnd = pinEnd;
        /* edge checks: exactly at the stick line inside, free just outside */
        const check = (label, y, expect) => {
          if (y < 0 || y > max) return;
          scrollTo(y);
          const top = topOf(el);
          const ok = expect === 'pinned' ? Math.abs(top - stickTop) <= tolerance : Math.abs(top - stickTop) > tolerance;
          row[`${label}`] = { y: Math.round(y), top, ok };
          if (!ok) row.failures.push({ label, y: Math.round(y), top, expect });
        };
        if (pinEnd - pinStart > 30) {
          check('atStart', pinStart + 10, 'pinned');
          check('atMid', (pinStart + pinEnd) / 2, 'pinned');
          check('atEnd', pinEnd - 10, 'pinned');
        }
        if (pinStart > 30) check('beforeStart', pinStart - 20, 'free');
        if (pinEnd + 30 < max) check('afterEnd', pinEnd + 20, 'free');
        results.push(row);
      }
      window.scrollTo(0, prevY);
      return results;
    },
    { selectors, tolerance: PIN_TOL },
  );
}

const browser = await launcher.launch();
const context = await browser.newContext({
  viewport: { width: VW, height: VH },
  locale: 'ar-LY',
  colorScheme: THEME === 'dark' ? 'dark' : 'light',
  reducedMotion: RM ? 'reduce' : 'no-preference',
  hasTouch: TOUCH,
  isMobile: TOUCH && VW < 768,
  deviceScaleFactor: TOUCH && VW < 768 ? 2 : 1,
});
const sessionUser = !ABS && ROLE !== 'guest' ? USERS[ROLE] ?? null : null;
if (!ABS && installMockApi) {
  await installMockApi(context, { sessionUser });
  await seedSession(context, sessionUser, { theme: THEME });
}
await context.addInitScript(INIT);
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 180)));
const cdp = await context.newCDPSession(page);

const report = {
  url: TARGET,
  engine: ENGINE,
  viewport: `${VW}x${VH}`,
  theme: THEME,
  input: TOUCH ? 'touch' : 'wheel',
  throttle: THROTTLE,
  reducedMotion: RM,
  errors,
  scroll: null,
  overflow: null,
  pins: null,
};

await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2400); /* let entrance motion finish so it is not counted as scroll jank */

report.overflow = await page.evaluate(({ vw }) => {
  const d = document.documentElement;
  return {
    scrollWidth: d.scrollWidth,
    clientWidth: d.clientWidth,
    viewport: vw,
    overflowX: d.scrollWidth > d.clientWidth + 1,
  };
}, { vw: VW });

if (THROTTLE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
report.scroll = await scrollOnce(page, cdp);
if (THROTTLE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

/* pin-stability pass over the resize ladder */
if (RESIZES.length) {
  let selectors = PIN_SELECTORS;
  if (!selectors.length) {
    selectors = await page.evaluate(() => {
      const found = new Set();
      for (const el of document.querySelectorAll('*')) {
        const pos = getComputedStyle(el).position;
        if (pos !== 'sticky' && pos !== 'fixed') continue;
        if (el.closest('header, nav, [role="banner"]')) continue;
        const parent = el.parentElement;
        if (!parent) continue;
        if (parent.getBoundingClientRect().height < el.getBoundingClientRect().height + 80) continue;
        const cls = el.className;
        if (typeof cls === 'string' && cls.trim()) found.add('.' + cls.trim().split(/\s+/)[0]);
      }
      return [...found].slice(0, 8);
    });
  }
  const baseline = await checkPins(page, selectors);
  const resized = {};
  for (const size of RESIZES) {
    const [rw, rh] = size.split('x').map(Number);
    await page.setViewportSize({ width: rw, height: rh });
    await page.waitForTimeout(1000); /* resize handlers + ScrollTrigger.refresh settle */
    resized[size] = await checkPins(page, selectors);
  }
  await page.setViewportSize({ width: VW, height: VH });
  await page.waitForTimeout(1000);
  const restored = await checkPins(page, selectors);
  const failures = [];
  const collect = (label, rows) => {
    rows.forEach((row, i) => {
      if (row.missing) return;
      for (const f of row.failures) failures.push({ size: label, selector: row.selector, ...f });
      if (label === 'restored') {
        const base = baseline[i];
        if (row.pinStart == null || base.pinStart == null) return;
        const dStart = Math.abs(base.pinStart - row.pinStart);
        const dEnd = Math.abs(base.pinEnd - row.pinEnd);
        if (dStart > PIN_TOL || dEnd > PIN_TOL) {
          failures.push({
            size: label,
            selector: row.selector,
            label: 'pin-range-shift',
            base: [base.pinStart, base.pinEnd],
            now: [row.pinStart, row.pinEnd],
            delta: round(Math.max(dStart, dEnd)),
          });
        }
      }
    });
  };
  collect('baseline', baseline);
  for (const [size, rows] of Object.entries(resized)) collect(size, rows);
  collect('restored', restored);
  report.pins = { selectors, baseline, resized, restored, failures, tolerance: PIN_TOL };
}

report.verdict = {
  overflowX: report.overflow.overflowX,
  frameP95: report.scroll.frames.p95 ?? null,
  frameOver34: report.scroll.frames.over34 ?? 0,
  longTasks: report.scroll.longTasks ?? [],
  pinJumps: report.pins ? report.pins.failures.length : 0,
};
const hardFail =
  report.overflow.overflowX ||
  (THROTTLE > 1 && report.scroll.frames.p95 != null && report.scroll.frames.p95 > 34) ||
  (report.pins ? report.pins.failures.length > 0 : false);
report.ok = !hardFail;

console.log(JSON.stringify(report, null, 2));
if (OUT) {
  mkdirSync(dirname(resolve(OUT)), { recursive: true });
  writeFileSync(resolve(OUT), JSON.stringify(report, null, 2));
}
await context.close();
await browser.close();
process.exit(hardFail ? 1 : 0);
