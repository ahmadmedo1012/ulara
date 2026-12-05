/**
 * reveal-pop probe (phase WEB reveal-on-scroll). Opt-in: REVEAL_PROBE=1.
 * Real touch scroll gestures via CDP at 4x CPU. Detector: any element that
 * changes opacity / transform / visibility within POP_MS after scroll end,
 * and any element still hidden (opacity<.99) while inside the viewport at
 * scroll end. Also frame p95 and frames >50ms per 1000px.
 * Output: JSON lines on stdout prefixed REVEAL_PROBE_RESULT.
 */
import { test } from '@playwright/test';
import { STUDENT_USER } from '../e2e/fixtures/api-fixtures';
import { installMockApi, seedSession } from '../e2e/fixtures/mock-transport';

const POP_MS = 300;
const WIDTHS = (process.env.PROBE_WIDTHS ?? '390').split(',').map(Number);
const ROUTES = (process.env.PROBE_ROUTES ?? '/').split(',');
const CPU = Number(process.env.PROBE_CPU ?? 4);
test.skip(!process.env.REVEAL_PROBE, 'opt-in');
test.setTimeout(240_000);

const INSTRUMENT = () => {
  const w = window as any;
  w.__p = { frames: [], samples: new Map(), scrollEnd: 0, lastScroll: 0, on: false };
  const sel = (el: Element) => {
    const c = (el.getAttribute('class') ?? '').split(/\s+/)[0];
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (c ? '.' + c : '') +
      (el.hasAttribute('data-reveal') ? '[data-reveal=' + el.getAttribute('data-reveal') + ']' : '');
  };
  const cand = () => Array.from(document.querySelectorAll('[data-reveal], [data-revealed], .w369-band, .w369-band-body, [data-stagger] > *, section, article, .card'));
  let prev = performance.now();
  const tick = (t: number) => {
    if (w.__p.on) {
      w.__p.frames.push(t - prev);
      const vh = innerHeight;
      for (const el of cand()) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -50 || r.top > vh + 50) continue;
        const cs = getComputedStyle(el);
        const m = cs.transform === 'none' ? 0 : new DOMMatrix(cs.transform).m42;
        const s = `${(+cs.opacity).toFixed(2)}|${m.toFixed(0)}|${cs.visibility}`;
        let rec = w.__p.samples.get(el);
        if (!rec) { rec = { name: sel(el), log: [] }; w.__p.samples.set(el, rec); }
        const last = rec.log[rec.log.length - 1];
        if (!last || last.s !== s) rec.log.push({ t, s, op: +cs.opacity, inVp: r.top < vh && r.bottom > 0 });
      }
    }
    prev = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const onS = () => { w.__p.lastScroll = performance.now(); };
  addEventListener('scroll', onS, { passive: true, capture: true });
};

async function swipe(cdp: any, x: number, dist: number, ms: number, hold: boolean) {
  const y0 = 690; const n = Math.max(8, Math.round(ms / 16));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let i = 1; i <= n; i++) {
    await new Promise((r) => setTimeout(r, ms / n));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - (dist * i) / n }] });
  }
  if (hold) await new Promise((r) => setTimeout(r, 140));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

for (const width of WIDTHS) {
  for (const route of ROUTES) {
    test(`pop ${route} @${width}`, async ({ browser }) => {
      const student = route.startsWith('/student');
      const ctx = await browser.newContext({
        baseURL: process.env.ULARA_E2E_BASE_URL ?? 'http://localhost:4173',
        viewport: { width, height: width >= 768 ? 900 : 780 }, deviceScaleFactor: 2,
        hasTouch: true, isMobile: width < 768, locale: 'ar', timezoneId: 'UTC',
      });
      await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch { /* */ } });
      if (student) await seedSession(ctx, STUDENT_USER, {});
      await installMockApi(ctx, { sessionUser: student ? STUDENT_USER : null });
      const page = await ctx.newPage();
      await page.addInitScript(INSTRUMENT);
      await page.goto(route);
      await page.waitForTimeout(2500);
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
      const scrollerInfo = await page.evaluate(() => {
        const c = document.querySelector('.content') as HTMLElement | null;
        const useC = !!c && c.scrollHeight > c.clientHeight + 10 && getComputedStyle(c).overflowY !== 'visible';
        return { useC, total: useC ? c!.scrollHeight : document.documentElement.scrollHeight };
      });
      const getY = () => page.evaluate(() => {
        const c = document.querySelector('.content') as HTMLElement | null;
        return c && c.scrollHeight > c.clientHeight + 10 && getComputedStyle(c).overflowY !== 'visible' ? c.scrollTop : scrollY;
      });
      const results: any[] = [];
      for (const mode of ['swipe', 'fling'] as const) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.evaluate(() => { const c = document.querySelector('.content') as HTMLElement | null; if (c) c.scrollTop = 0; });
        await page.waitForTimeout(800);
        await page.evaluate(() => { const p = (window as any).__p; p.frames = []; p.samples.clear(); p.on = true; });
        let dist = 0; const ends: number[] = [];
                for (let i = 0; i < Number(process.env.PROBE_STEPS ?? 14); i++) {
          const y0 = await getY();
          await swipe(cdp, width / 2, mode === 'swipe' ? 520 : 600, mode === 'swipe' ? 650 : 110, mode === 'swipe');
          const t = await page.evaluate(() => new Promise<number>((res) => {
            const p = (window as any).__p; let last = p.lastScroll;
            const chk = () => { if (performance.now() - p.lastScroll > 120 && p.lastScroll >= last) res(p.lastScroll); else { last = p.lastScroll; setTimeout(chk, 40); } };
            setTimeout(chk, 150);
          }));
          ends.push(t);
          await page.waitForTimeout(POP_MS + 150);
          const y1 = await getY();
          dist += Math.max(0, y1 - y0);
          if (y1 - y0 < 5) break;
        }
        const out = await page.evaluate(({ ends, POP_MS }) => {
          const p = (window as any).__p; p.on = false;
          const fr: number[] = p.frames.slice().sort((a: number, b: number) => a - b);
          const p95 = fr[Math.floor(fr.length * 0.95)] ?? 0;
          const over50 = fr.filter((x) => x > 50).length;
          const isPop = (st: string) => { const [o = '1', ty = '0'] = st.split('|'); return +o < 0.9 || Math.abs(+ty) >= 3; };
          const pops: any[] = []; const hiddenAtEnd: any[] = []; const midScroll = { changed: 0 };
          for (const rec of p.samples.values()) {
            for (const e of rec.log.slice(1)) {
              const within = ends.some((te: number) => e.t >= te && e.t <= te + POP_MS) && isPop(e.s);
              if (within) pops.push({ el: rec.name, s: e.s, dt: Math.round(e.t - ends.reduce((a: number, te: number) => (e.t >= te ? te : a), 0)) });
              else midScroll.changed++;
            }
            for (const te of ends) {
              const at = rec.log.filter((e: any) => e.t <= te).pop();
              if (at && at.inVp && at.op < 0.99) hiddenAtEnd.push({ el: rec.name, op: at.op });
            }
          }
          const uniq = (a: any[]) => Array.from(new Set(a.map((x) => x.el)));
          return { frames: fr.length, p95: +p95.toFixed(1), over50, pops: pops.length, popEls: uniq(pops).slice(0, 8), popDetail: pops.slice(0, 6), hiddenAtEnd: hiddenAtEnd.length, hiddenEls: uniq(hiddenAtEnd).slice(0, 8), midScrollChanges: midScroll.changed };
        }, { ends, POP_MS });
        results.push({ route, width, mode, cpu: CPU, dist, over50per1000: dist ? +(out.over50 / (dist / 1000)).toFixed(2) : null, scroller: scrollerInfo.useC ? '.content' : 'window', total: scrollerInfo.total, ...out });
      }
      for (const r of results) console.log('REVEAL_PROBE_RESULT ' + JSON.stringify(r));
      await ctx.close();
    });
  }
}
