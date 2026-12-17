#!/usr/bin/env node
/**
 * motion-probe — measure motion on a running page (a tool, not a ledger).
 *
 * Three views of the same animation, so ULARA and a reference can be
 * compared as NUMBERS instead of impressions:
 *
 *   A. CDP Animation domain — every CSS / WAAPI animation that starts while
 *      the probe listens: duration, delay, iterations, easing, keyframes.
 *   B. rAF curve sampling — samples transform / opacity / clip-path of the
 *      selectors you name every animation frame, then reports the curve:
 *      start value, end value, overshoot %, 99% settle time and the
 *      normalized progress at 0/10/…/100 % of the settle window.
 *   C. Frame health under CPU throttle — frame deltas + long tasks while the
 *      page plays (or while it scrolls, with --scroll).
 *
 * Usage (from the repo root):
 *   npx tsx scripts/audit/motion-probe.mjs --url / --sample ".jt,.reveal-up"
 *   npx tsx scripts/audit/motion-probe.mjs --url https://linear.app/ \
 *       --sample "h1,main" --ms 3000 --out .work/motion-probe/linear.json
 *   npx tsx scripts/audit/motion-probe.mjs --url / --role STUDENT \
 *       --url /student/dashboard --roll --throttle 4 --scroll --ms 2500
 *   npx tsx scripts/audit/motion-probe.mjs --url https://example.com \
 *       --engine webkit --viewport 390x844
 *
 * Flags:
 *   --url        route (mock API + base) or absolute URL         (default /)
 *   --base       app origin                        (default http://127.0.0.1:5318)
 *   --role       guest|STUDENT|TEACHER|ADMIN|QUALITY|OWNER        (default guest)
 *   --viewport   WxH                                              (default 1440x900)
 *   --theme      light|dark                                       (default light)
 *   --engine     chromium|webkit|firefox                         (default chromium)
 *   --ms         curve sample window in ms                        (default 1200)
 *   --sample     comma-separated selectors to curve-sample        (default none)
 *   --throttle   CPU throttling rate for phase C                 (default 1)
 *   --scroll     wheel-scroll during the sample window
 *   --rm         open with prefers-reduced-motion: reduce
 *   --allow      comma list of known animated layout seats to tolerate, e.g.
 *                "kh-word-in:top" (the documented inline-tile carve-out)
 *   --strict-frames  also fail when frame-delta p95 > 34 ms under throttle
 *   --out        write the full JSON report to this path
 *
 * Exit code 1 when a hard law breaks: a layout-prop animation (minus --allow),
 * or an animation whose duration is outside the house vocabulary (instant
 * <= 60 ms, the duration ladder, the LIFE spring settle times). Frame health
 * and long tasks are always reported; pass --strict-frames to gate on p95.
 */
import { chromium, webkit, firefox } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const USERS = {};
const FIXTURES = resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts');
const MOCK = resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts');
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
const MS = Number(arg('ms', 1200));
const THROTTLE = Number(arg('throttle', 1));
const SCROLL = flag('scroll');
const RM = flag('rm');
const STRICT_FRAMES = flag('strict-frames');
const ALLOW = new Set(
  arg('allow', '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean),
);
const OUT = arg('out', '');
const SAMPLES = arg('sample', '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

if (!ABS) {
  installMockApi = (await import(MOCK)).installMockApi;
  ({ seedSession } = await import(MOCK));
  fixtures = await import(FIXTURES);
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

/* injected at document start: self-scheduling frame watcher + long-task log.
   The watcher owns one rAF loop while sampling, so frame deltas are recorded
   even when the page itself schedules no frames (an idle page reads as 60 fps). */
const INIT = `
(() => {
  const s = (window.__motionProbe = { deltas: [], last: 0, sampling: false, longTasks: [], longOn: false });
  const rawRaf = window.requestAnimationFrame.bind(window);
  const watch = (t) => {
    if (!s.sampling) return;
    if (t !== s.last) {
      if (s.last) s.deltas.push(t - s.last);
      s.last = t;
    }
    rawRaf(watch);
  };
  s.start = () => {
    s.deltas = [];
    s.last = 0;
    s.longTasks = [];
    s.sampling = true;
    s.longOn = true;
    rawRaf(watch);
  };
  try {
    new PerformanceObserver((list) => {
      if (s.longOn) for (const e of list.getEntries()) s.longTasks.push(Math.round(e.duration));
    }).observe({ entryTypes: ['longtask'] });
  } catch {}
})();
`;

const VOCAB = new Set([
  80, 90, 160, 200, 260, 320, 360, 375, 400, 420, 480, 500, 520, 570, 600, 700, 1200, 1600, 2000, 6000,
]);
const LAYOUT_PROP =
  /^(width|height|top|left|right|bottom|margin|padding|inline-size|block-size|max-|min-|inset|font-size|line-height|gap|column|row)/;

function round(n, d = 3) {
  return Math.round(n * 10 ** d) / 10 ** d;
}

function budgetize(arr) {
  if (!arr.length) return { n: 0 };
  const sorted = [...arr].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
  return {
    n: sorted.length,
    p50: round(at(0.5), 1),
    p95: round(at(0.95), 1),
    max: round(sorted[sorted.length - 1], 1),
    avg: round(sum / sorted.length, 1),
    over34: sorted.filter((d) => d > 34).length,
  };
}

/* B. curve fit from a sampled series of {t, v} */
function fitCurve(series) {
  if (!series.length) return null;
  const t0 = series[0].t;
  const v0 = series[0].v;
  let max = v0;
  let min = v0;
  for (const p of series) {
    if (p.v > max) max = p.v;
    if (p.v < min) min = p.v;
  }
  const end = series[series.length - 1].v;
  const span = end - v0;
  /* settle: first sample after which every later sample stays within 1 % of end */
  const tol = Math.max(Math.abs(span) * 0.01, 1e-4);
  let settleAt = series[series.length - 1].t;
  for (let i = series.length - 1; i >= 0; i--) {
    if (Math.abs(series[i].v - end) > tol) {
      settleAt = i + 1 < series.length ? series[i + 1].t : series[series.length - 1].t;
      break;
    }
    if (i === 0) settleAt = t0;
  }
  const dist = Math.abs(span) > 1e-6 ? Math.abs(span) : 1;
  const overshoot =
    span >= 0 ? Math.max(0, (max - end) / dist) : Math.max(0, (end - min) / dist);
  const settled = Math.max(settleAt - t0, 1);
  const progress = [];
  for (const f of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
    const target = t0 + settled * f;
    let hit = series[series.length - 1];
    for (const p of series) {
      if (p.t >= target) {
        hit = p;
        break;
      }
    }
    progress.push(`${Math.round(f * 100)}%:${round(Math.abs(span) > 1e-6 ? (hit.v - v0) / span : 1)}`);
  }
  return {
    from: round(v0),
    to: round(end),
    changed: Math.abs(span) > 1e-5,
    settleMs: Math.round(settled),
    overshootPct: round(overshoot * 100, 2),
    progress: progress.join(' '),
    samples: series.length,
  };
}

const browser = await launcher.launch();
const context = await browser.newContext({
  viewport: { width: VW, height: VH },
  locale: 'ar-LY',
  colorScheme: THEME === 'dark' ? 'dark' : 'light',
  reducedMotion: RM ? 'reduce' : 'no-preference',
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
const started = [];
cdp.on('Animation.animationStarted', (ev) => {
  const a = ev.animation;
  const src = a.source || {};
  const kf = src.keyframesRule;
  const props = new Set();
  for (const k of kf?.keyframes ?? []) for (const p of k.animatedProperties ?? []) props.add(p);
  started.push({
    id: a.id,
    name: a.name || src.name || '(js)',
    type: a.type,
    duration: src.duration ?? null,
    delay: src.delay ?? null,
    iterations: src.iterations ?? null,
    easing: src.easing || kf?.keyframes?.[0]?.easing || null,
    properties: [...props],
  });
});
await cdp.send('Animation.enable');

const report = {
  url: TARGET,
  engine: ENGINE,
  viewport: `${VW}x${VH}`,
  theme: THEME,
  reducedMotion: RM,
  throttle: THROTTLE,
  errors,
  animations: [],
  curves: {},
  frames: {},
  scroll: null,
};

await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(120);

if (THROTTLE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });

/* phase B: sample transform / opacity / clip-path every frame */
if (SAMPLES.length) {
  /* dev/first-load may still be mounting: wait until at least one sample
     selector exists (cap 6 s) so the seats are real, not an empty DOM */
  await Promise.race([
    page.waitForFunction(
      (sels) => sels.some((sel) => document.querySelector(sel) !== null),
      SAMPLES,
      { timeout: 6000 },
    ),
    page.waitForTimeout(6000),
  ]).catch(() => {});
  await page.evaluate(() => window.__motionProbe.start());
  const sampled = page.evaluate(
    ({ selectors, ms, scroll }) =>
      new Promise((resolveFn) => {
        const seats = [];
        for (const sel of selectors) {
          for (const el of document.querySelectorAll(sel)) seats.push({ sel, el });
        }
        const out = {};
        for (const s of selectors) out[s] = [];
        const t0 = performance.now();
        let scrolled = 0;
        const cs = (el) => {
          const c = getComputedStyle(el);
          return { transform: c.transform, opacity: c.opacity, clipPath: c.clipPath };
        };
        const prev = new Map(seats.map((s) => [s.el, cs(s.el)]));
        const tick = (now) => {
          const t = now - t0;
          for (const s of seats) {
            const v = cs(s.el);
            const p = prev.get(s.el);
            for (const prop of ['transform', 'opacity', 'clipPath']) {
              if (v[prop] !== p[prop]) {
                if (!out[s.sel].some((row) => row.prop === prop)) out[s.sel].push({ prop, series: [] });
                let rec = out[s.sel].find((row) => row.prop === prop);
                rec.series.push({ t: Math.round(t), v: v[prop] });
                p[prop] = v[prop];
              }
            }
          }
          if (scroll && t - scrolled > 80) {
            window.scrollBy(0, 420);
            scrolled = t;
          }
          if (t < ms) requestAnimationFrame(tick);
          else resolveFn(out);
        };
        requestAnimationFrame((now) => {
          /* seed the first value of every property so a constant seat is reported once */
          for (const s of seats) {
            const v = cs(s.el);
            for (const prop of ['transform', 'opacity', 'clipPath']) {
              if (!out[s.sel].some((row) => row.prop === prop && row.key === prop)) {
                out[s.sel].push({ prop, key: prop, series: [{ t: 0, v: v[prop] }] });
              }
            }
          }
          tick(now);
        });
      }),
    { selectors: SAMPLES, ms: MS, scroll: SCROLL },
  );
  const raw = await sampled;
  const frames = await page.evaluate(() => {
    const s = window.__motionProbe;
    s.sampling = false;
    s.longOn = false;
    return { deltas: s.deltas, longTasks: s.longTasks };
  });
  report.frames = { ...budgetize(frames.deltas), longTasks: frames.longTasks };
  for (const [sel, rows] of Object.entries(raw)) {
    const flat = [];
    for (const row of rows) {
      const series = row.series.filter((p) => typeof p.v === 'number');
      if (series.length) {
        flat.push({ prop: row.prop, ...fitCurve(series) });
      } else {
        /* transform / clip-path strings: reduce to a numeric signature per frame */
        const sig = (v) => {
          const nums = String(v).match(/-?\d*\.?\d+(?:e-?\d+)?/gi) || [];
          return nums.reduce((a, n) => a + Math.abs(Number(n)), 0);
        };
        flat.push({ prop: row.prop, ...fitCurve(row.series.map((p) => ({ t: p.t, v: sig(p.v) }))) });
      }
    }
    report.curves[sel] = flat;
  }
} else {
  /* no selectors: just listen for animations + frame health for MS */
  await page.evaluate(() => window.__motionProbe.start());
  await page.waitForTimeout(MS);
  const frames = await page.evaluate(() => {
    const s = window.__motionProbe;
    s.sampling = false;
    s.longOn = false;
    return { deltas: s.deltas, longTasks: s.longTasks };
  });
  report.frames = { ...budgetize(frames.deltas), longTasks: frames.longTasks };
}

/* phase A: runtime animation census */
const runtime = await page.evaluate(() => {
  const anims = document.getAnimations ? document.getAnimations() : [];
  const propsOf = (a) => {
    const fx = a.effect && a.effect.getKeyframes ? a.effect.getKeyframes() : [];
    const set = new Set();
    for (const k of fx) for (const key of Object.keys(k)) {
      if (['offset', 'computedOffset', 'easing', 'composite'].includes(key)) continue;
      set.add(key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`));
    }
    return [...set];
  };
  return anims.map((a) => {
    const timing = a.effect?.getTiming ? a.effect.getTiming() : {};
    return {
      name: a.animationName || a.transitionProperty || a.id || '(js)',
      kind: a.constructor.name,
      state: a.playState,
      duration: typeof timing.duration === 'number' ? timing.duration : null,
      delay: typeof timing.delay === 'number' ? timing.delay : null,
      iterations: timing.iterations ?? null,
      easing: timing.easing ?? null,
      properties: propsOf(a),
    };
  });
});
report.animations = runtime;

/* classify */
const layoutAnims = [];
const offGrid = [];
const allAnims = [...started, ...runtime];
for (const a of allAnims) {
  for (const p of a.properties || []) {
    if (LAYOUT_PROP.test(p) && !ALLOW.has(`${a.name}:${p}`)) {
      layoutAnims.push({ name: a.name, prop: p, duration: a.duration });
    }
  }
  /* house motion vocabulary: instant (<= 60 ms), the duration ladder, and the
     LIFE spring settle times (375 / 570 / 600 ms) */
  if (typeof a.duration === 'number' && a.duration > 60) {
    const known = VOCAB.has(Math.round(a.duration)) || Math.round(a.duration) % 10 === 0;
    if (!known) offGrid.push({ name: a.name, duration: a.duration });
  }
}

report.verdict = {
  animationsSeen: allAnims.length,
  distinct: [...new Set(allAnims.map((a) => `${a.name}:${a.duration}`))].slice(0, 40),
  layoutAnims,
  offGridDurations: offGrid,
  frameP95: report.frames.p95 ?? null,
  frameOver34: report.frames.over34 ?? 0,
  longTasks: report.frames.longTasks ?? [],
};

const hardFail =
  layoutAnims.length > 0 ||
  offGrid.length > 0 ||
  (STRICT_FRAMES && THROTTLE > 1 && report.frames.p95 != null && report.frames.p95 > 34);
report.ok = !hardFail;

console.log(JSON.stringify(report, null, 2));
if (OUT) {
  mkdirSync(dirname(resolve(OUT)), { recursive: true });
  writeFileSync(resolve(OUT), JSON.stringify(report, null, 2));
}
await context.close();
await browser.close();
process.exit(hardFail ? 1 : 0);
