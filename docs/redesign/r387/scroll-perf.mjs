// scroll-perf.mjs: scroll smoothness instrument (r387 lane P).
// usage: node scroll-perf.mjs --base http://127.0.0.1:4173 --routes / /about --cpu 4 --speed 1500 --out /tmp/sp.json
// --layers 1 adds layer count + memory estimate (upper bound: Chromium tiles contents, so real backing is smaller).
import { chromium } from 'playwright';
import fs from 'node:fs';
const a = process.argv.slice(2);
const get = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const base = get('base', 'http://127.0.0.1:4173');
const cpu = +get('cpu', 4);
const speed = +get('speed', 1500);
const reps = +get('reps', 1);
const out = get('out', '/tmp/scroll-perf.json');
const ri = a.indexOf('--routes');
const routes = [];
if (ri >= 0) for (let k = ri + 1; k < a.length && !a[k].startsWith('--'); k++) routes.push(a[k]);
if (!routes.length) routes.push('/');
const devices = {
  desktop1440: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: true },
  pixel7: { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36' },
  iphone13: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1' },
};
const devNames = get('device', 'pixel7').split(',');
const init = () => {
  window.__sp = { frames: [], long: [], loaf: [], cls: 0, scrollEvents: 0 };
  try { new PerformanceObserver(l => l.getEntries().forEach(e => __sp.long.push({ d: e.duration, t: e.startTime }))).observe({ type: 'longtask', buffered: true }); } catch {}
  try { new PerformanceObserver(l => l.getEntries().forEach(e => __sp.loaf.push({ d: e.duration, t: e.startTime,
    scripts: (e.scripts || []).map(s => ({ d: s.duration, src: s.sourceURL, fn: s.sourceFunctionName, inv: s.invoker, type: s.invokerType, forced: s.forcedStyleAndLayoutDuration, pos: s.sourceCharPosition })) }))).observe({ type: 'long-animation-frame', buffered: true }); } catch {}
  try { new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) __sp.cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch {}
  // count only: reading scrollY/scrollTop in a scroll handler forces layout and would skew the numbers (r387 P: the ~15-25ms 'onscroll forced layout' seen earlier was this probe)
  addEventListener('scroll', () => { __sp.scrollEvents++; }, { capture: true, passive: true });
  window.__spRun = false; let last = 0;
  const tick = t => { if (window.__spRun && last) __sp.frames.push(t - last); last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};
const pct = (arr, p) => { if (!arr.length) return 0; const s = [...arr].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

// NOTE: Input.synthesizeScrollGesture(touch) is a no-op in headless chromium here (scrollY stays 0,
// verified on a trivial page), so touch scroll is driven by real Input.dispatchTouchEvent drags,
// one 16 ms step per frame, in swipes that fit the viewport. dir -1 = content moves up (scroll down).
async function swipe(cdp, page, dir, dist, speed, vh, box) {
  const bx = box ? Math.round(box.x + box.width / 2) : 200;
  const by = box ? Math.round(box.y) : 0;
  const stepPx = Math.max(1, Math.round(speed * 0.016));
  const span = Math.round(vh * 0.6);
  let left = dist;
  while (left > 0) {
    const len = Math.min(span, left);
    const y0 = by + (dir === -1 ? Math.round(vh * 0.85) : Math.round(vh * 0.85) - len);
    let moved = 0;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bx, y: y0 }] });
    while (moved < len) {
      moved = Math.min(len, moved + stepPx);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: bx, y: y0 + dir * moved }] });
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.evaluate((sel) => { const sc = document.querySelector(sel); __sp.maxY = Math.max(__sp.maxY || 0, scrollY, sc ? sc.scrollTop : 0); }, get('scroller', '.content'));
    left -= len;
  }
}
const browser = await chromium.launch();
const results = [];
for (const dn of devNames) for (const route of routes) {
  // --rm 1: emulate prefers-reduced-motion (variant arm: gates chartAnimation() to false, reveals to instant fades)
  const ctx = await browser.newContext({ ...devices[dn], ...(get('rm', '') ? { reducedMotion: 'reduce' } : {}) });
  // --role STUDENT|TEACHER|ADMIN|QUALITY|OWNER seats a session over the e2e mock transport
  // (needs tsx: `npx tsx docs/redesign/r387/scroll-perf.mjs ...` from the repo root).
  const role = get('role', '');
  if (role) {
    const mt = await import('../../../frontend/tests/e2e/fixtures/mock-transport.ts');
    const fx = await import('../../../frontend/tests/e2e/fixtures/api-fixtures.ts');
    const user = fx.ROLE_USERS[role];
    await mt.seedSession(ctx, user, { theme: 'light', selectedInstitution: role === 'ADMIN' });
    await mt.installMockApi(ctx, { sessionUser: user, selectedInstitution: role === 'ADMIN', routes: mt.standardRoutes() });
  }
  if (get('exam-start', '')) {
    // --exam-start: stub POST .../exams/templates/<id>/start with a 30-question MCQ attempt so the runner has real height
    const qs = Array.from({ length: 30 }, (_, i) => ({ id: 'q' + i, type: 'MCQ', prompt: 'سؤال رقم ' + (i + 1) + ': ما الخيار الصحيح في هذه الحالة الدراسية؟', choices: ['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث', 'الخيار الرابع'], points: 2 }));
    await ctx.route('**/api/v1/exams/templates/*/start', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { attemptId: 'att_perf', expiresAt: new Date(Date.now() + 3600e3).toISOString(), durationMin: 60, title: 'اختبار قياس الأداء', questions: qs } }) }));
  }
  // --stub 'GLOB=/path/body.json' answers matching API calls with that JSON body (seeded long lists)
  if (get('stub', '')) { const [glob, file] = get('stub', '').split('='); const body = fs.readFileSync(file, 'utf8'); await ctx.route(glob, r => r.fulfill({ status: 200, contentType: 'application/json', body })); }
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
  const page = await ctx.newPage();
  await page.addInitScript(init);
  // --commits: count React commits and which components performed work while scrolling (use an unminified build for names)
  if (get('commits', '')) await page.addInitScript(() => {
    const c = window.__commits = { n: 0, names: {}, first: {} };
    const nm = (t) => t && (t.displayName || t.name || (t.render && (t.render.displayName || t.render.name)) || (t.type && nm(t.type))) || null;
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { renderers: new Map(), supportsFiber: true, inject() { return 1; }, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, checkDCE() {},
      onCommitFiberRoot(_id, root) {
        if (!window.__spRun) return;
        c.n++;
        let k = 0;
        const st = [root.current.child];
        while (st.length) { const f = st.pop(); if (!f) continue; if (f.sibling) st.push(f.sibling); if (f.child && (!f.alternate || f.child !== f.alternate.child)) st.push(f.child);
          if (f.alternate && (f.flags & 1) && (f.tag === 0 || f.tag === 1 || f.tag === 11 || f.tag === 14 || f.tag === 15)) { const n = nm(f.type) || 'anon'; { let a = f.return; while (a && !(a.alternate && (a.flags & 1) && [0, 1, 11, 14, 15].includes(a.tag))) a = a.return; const pn = a ? (nm(a.type) || 'anon') : 'ROOT'; if (pn === 'ROOT' || true) { const key = n + ' <- nearest working ancestor ' + pn; if (pn === 'ROOT') c.first[n] = (c.first[n] || 0) + 1; } } c.names[n] = (c.names[n] || 0) + 1; } }
      } };
  });
  // --transitions: count transitionrun events (property @ target selector) while scrolling
  if (get('transitions', '')) await page.addInitScript(() => {
    window.__transSeen = {};
    document.addEventListener('transitionrun', (e) => {
      if (!window.__spRun) return;
      const t = e.target;
      const sel = t ? t.tagName.toLowerCase() + (typeof t.className === 'string' && t.className ? '.' + t.className.trim().split(/\s+/).slice(0, 2).join('.') : '') : '?';
      const k = e.propertyName + ' @ ' + sel;
      window.__transSeen[k] = (window.__transSeen[k] || 0) + 1;
    }, true);
  });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  // --layers: layer count + memory estimate via CDP LayerTree (r387 §3.1 LayerTree gap).
  // Memory estimate = sum of layer width*height x dsf^2 x RGBA 4 bytes on the last snapshot
  // (pessimistic upper bound: Chromium tiles large layers instead of backing them whole).
  // NOTE: enable must come AFTER navigation - in this headless build the domain's enabled
  // state does not survive page load (enable-then-goto emits zero layerTreeDidChange).
  const layerSnaps = [];
  const layersOn = !!get('layers', '');
  await page.goto(base + route, { waitUntil: 'load' }).catch(() => {});
  if (get('css', '')) await page.addStyleTag({ content: get('css', '') });
  await page.waitForTimeout(+get('settle', 2500));
  // app routes scroll inside .content (window is pinned): measure that scroller when it is the scrollable one
  // --click SELECTOR opens a sheet/drawer first; --scroller SELECTOR names the element scrolled inside it
  if (get('click', '')) { await page.click(get('click', '')).catch(() => {}); await page.waitForTimeout(1200); }
  if (layersOn) {
    await cdp.send('LayerTree.enable');
    cdp.on('LayerTree.layerTreeDidChange', (e) => { if (e.layers) layerSnaps.push(e.layers); });
    // kick one change so the first full snapshot arrives even before the scroll passes
    await page.evaluate(() => { scrollTo(0, scrollY + 1); scrollTo(0, scrollY - 1); });
    await page.waitForTimeout(300);
  }
  // --anims: list the running CSS animations/transitions after settle (name, target selector, count, iterations)
  const anims = get('anims', '') ? await page.evaluate(() => { const out = {}; for (const a of document.getAnimations()) { const t = a.effect && a.effect.target; const sel = t ? (t.tagName.toLowerCase() + (t.className && typeof t.className === 'string' ? '.' + t.className.trim().split(/\s+/).slice(0, 2).join('.') : '')) : '?'; const nm = a.animationName || a.transitionProperty || a.constructor.name; const it = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming().iterations : '?'; const k = nm + ' @ ' + sel + ' it=' + it + ' ' + a.playState; out[k] = (out[k] || 0) + 1; } return Object.entries(out).sort((x, y) => y[1] - x[1]).slice(0, 20); }) : undefined;
  if (get('anims', '')) await page.evaluate(() => { window.__animSeen = {}; setInterval(() => { if (!window.__spRun) return; for (const a of document.getAnimations()) { const t = a.effect && a.effect.target; const sel = t ? t.tagName.toLowerCase() + (typeof t.className === 'string' && t.className ? '.' + t.className.trim().split(/\\s+/).slice(0, 2).join('.') : '') : '?'; const k = (a.animationName || a.transitionProperty || '?') + ' @ ' + sel + (a.animationName ? '' : ' (transition)'); window.__animSeen[k] = (window.__animSeen[k] || 0) + 1; } }, 100); });
  const scrollerSel = get('scroller', '.content');
  const scBox = get('scroller', '') ? await page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }, scrollerSel) : null;
  const total = await page.evaluate((sel) => {
    const sc = document.querySelector(sel);
    const win = document.documentElement.scrollHeight - innerHeight;
    return sc && sc.scrollHeight - sc.clientHeight > win ? sc.scrollHeight - sc.clientHeight : win;
  }, scrollerSel);
  const vh = devices[dn].viewport.height;
  const traceCats = ['devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'v8.execute', 'blink.user_timing', 'loading'];
  if (get('trace', '')) traceCats.push('toplevel', 'cc', 'gpu', 'benchmark', 'viz', 'disabled-by-default-cc.debug', 'disabled-by-default-gpu.debug', 'disabled-by-default-viz.debug');
  await cdp.send('Tracing.start', { transferMode: 'ReturnAsStream', traceConfig: { includedCategories: traceCats } });
  if (get('profile', '')) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
  await page.evaluate(() => { __sp.frames = []; __sp.long = []; __sp.loaf = []; __sp.cls = 0; __sp.scrollEvents = 0; __spRun = true; });
  const t0 = Date.now();
  let scrolled = 0;
  for (let r = 0; r < reps; r++) {
    for (const dir of [-1, 1]) /* -1 = scroll down, +1 = back up */ {
      const dist = Math.max(0, Math.min(total - 40, +get('maxpx', 6000)));
      await swipe(cdp, page, dir, dist, speed, scBox ? scBox.height : vh, scBox);
      scrolled += dist;
    }
  }
  const secs = (Date.now() - t0) / 1000;
  const m = await page.evaluate(() => { __spRun = false; return __sp; });
  const animsDuring = get('anims', '') ? await page.evaluate(() => Object.entries(window.__animSeen).sort((a, b) => b[1] - a[1]).slice(0, 20)) : undefined;
  const commits = get('commits', '') ? await page.evaluate(() => ({ n: window.__commits.n, first: window.__commits.first, top: Object.entries(window.__commits.names).sort((a, b) => b[1] - a[1]).slice(0, 45) })) : undefined;
  const transitions = get('transitions', '') ? await page.evaluate(() => Object.entries(window.__transSeen).sort((a, b) => b[1] - a[1]).slice(0, 25)) : undefined;
  let profileTop;
  if (get('profile', '')) {
    const { profile: pr } = await cdp.send('Profiler.stop');
    const self = new Map(); const byId = new Map(pr.nodes.map(n => [n.id, n]));
    pr.samples.forEach((id, i) => { self.set(id, (self.get(id) || 0) + (pr.timeDeltas[i] || 0)); });
    const agg = {};
    for (const [id, us] of self) { const n = byId.get(id); const cf = n.callFrame; const k = (cf.functionName || '(anon)') + ' ' + cf.url.split('/').pop() + ':' + cf.lineNumber; agg[k] = (agg[k] || 0) + us / 1000; }
    profileTop = Object.entries(agg).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => [k, +v.toFixed(0)]);
  }
  let layers;
  if (layersOn) {
    const last = layerSnaps.at(-1) || [];
    const areaOf = (l) => Math.round((l.width || 0) * (l.height || 0));
    const dsf = devices[dn].deviceScaleFactor || 1;
    const totalArea = last.reduce((s, l) => s + areaOf(l), 0);
    const top = [];
    for (const l of [...last].sort((x, y) => areaOf(y) - areaOf(x)).slice(0, 6)) {
      let reasons = [];
      try { const r = await cdp.send('LayerTree.compositingReasons', { layerId: l.layerId }); reasons = r.compositingReasons || []; } catch {}
      top.push({ w: Math.round(l.width || 0), h: Math.round(l.height || 0), kpx: Math.round(areaOf(l) / 1000), reasons: reasons.slice(0, 3) });
    }
    layers = { count: last.length, maxCount: Math.max(0, ...layerSnaps.map(s => s.length)), totalAreaKpx: Math.round(totalArea / 1000), estMemMB: +(totalArea * dsf * dsf * 4 / 1e6).toFixed(1), snaps: layerSnaps.length, top };
  }
  const done = new Promise(res => cdp.once('Tracing.tracingComplete', res));
  await cdp.send('Tracing.end');
  const { stream } = await done;
  let raw = ''; for (;;) { const c = await cdp.send('IO.read', { handle: stream }); raw += c.data; if (c.eof) break; }
  let ev = []; try { ev = JSON.parse(raw).traceEvents ?? JSON.parse(raw); } catch {}
  const cat = { Scripting: 0, Rendering: 0, Layout: 0, Paint: 0, Composite: 0 };
  const map = { FunctionCall: 'Scripting', EvaluateScript: 'Scripting', 'v8.callFunction': 'Scripting', UpdateLayoutTree: 'Rendering', RecalculateStyles: 'Rendering', Layout: 'Layout', Paint: 'Paint', PrePaint: 'Paint', Layerize: 'Composite', 'Commit': 'Composite', CompositeLayers: 'Composite' };
  let layouts = 0, forced = 0;
  for (const e of ev) { if (e.ph === 'X' && map[e.name]) cat[map[e.name]] += e.dur / 1000; if (e.name === 'Layout' && e.ph === 'X') layouts++; if (e.name === 'UpdateLayoutTree' && e.args?.beginData?.stackTrace) forced++; }
  let traceAgg;
  if (get('trace', '')) {
    const byKey = {};
    for (const e of ev) { if (e.ph !== 'X' || !e.dur) continue; const k = e.name + ' tid' + e.tid; byKey[k] = (byKey[k] || 0) + e.dur / 1000; }
    traceAgg = Object.entries(byKey).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => [k, +v.toFixed(1)]);
  }
  const f = m.frames, per = scrolled / 1000 || 1;
  const gt = n => f.filter(x => x > n).length;
  const scripts = m.loaf.flatMap(l => l.scripts.map(s => ({ ...s, t: l.t }))).sort((x, y) => y.d - x.d).slice(0, 8);
  results.push({ device: dn, route, cpu, speed, scrolledPx: scrolled, secs: +secs.toFixed(1), frames: f.length,
    p50: +pct(f, .5).toFixed(1), p95: +pct(f, .95).toFixed(1), p99: +pct(f, .99).toFixed(1),
    gt20_per1000: +(gt(20) / per).toFixed(2), gt33_per1000: +(gt(33) / per).toFixed(2), gt50_per1000: +(gt(50) / per).toFixed(2),
    longtasks: m.long.length, longtaskMax: Math.max(0, ...m.long.map(l => l.d)), loaf: m.loaf.length, cls: +m.cls.toFixed(3),
    scrollEvents: m.scrollEvents, maxY: m.maxY ?? 0, totalPx: total, mainMsPerSec: Object.fromEntries(Object.entries(cat).map(([k, v]) => [k, +(v / secs).toFixed(0)])), layouts, topScripts: scripts, commits, transitions, profileTop, anims, animsDuring, traceAgg, layers });
  console.log(JSON.stringify(results.at(-1)));
  await ctx.close();
}
fs.writeFileSync(out, JSON.stringify(results, null, 2));
await browser.close();
