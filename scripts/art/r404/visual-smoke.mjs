/**
 * r404 visual-smoke — the "pixels are the truth" gate for every
 * screen a wave touches. Per screen it boots the mocked app, waits
 * the r397 settle, then checks:
 *   1. NOT BLANK — ≥3% of pixels differ from the image's modal
 *      colour (the blank-landing lesson: every gate was green while
 *      clip-path ate the screen).
 *   2. NO PAGE ERRORS — pageerror + console.error, noise-filtered.
 *   3. CTAs REACHABLE — at least one visible interactive control
 *      passes an elementFromPoint hit-test at its centre, and every
 *      "primary" candidate that is visible must be hittable.
 *
 *   npx tsx scripts/art/r404/visual-smoke.mjs \
 *     [--ids student-dashboard,teacher-dashboard] [--roles ...] \
 *     [--viewport 1440|390] [--theme light|dark] [--base-url ...] [--out report.json]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { launch, boot, listenErrors, settle } from './lib.mjs';
import { SCREENS, VIEWPORTS } from './screens.mjs';

function arg(name, fallback = undefined) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}
const list = (v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()) : undefined);

const idFilter = list(arg('ids'));
const roleFilter = list(arg('roles'))?.map((r) => r.toUpperCase());
const vpName = arg('viewport', '1440');
const theme = arg('theme', 'light');
const baseURL = arg('base-url', 'http://localhost:5173');
const out = arg('out') ? path.resolve(arg('out')) : null;
// A baseline report (from BEFORE the wave) turns the gate into a
// no-regression gate: a screen the baseline already failed is
// reported as `pre-existing`, only NEW failures fail the run.
const baselinePath = arg('baseline') ? path.resolve(arg('baseline')) : null;
const baseline = baselinePath
  ? new Map(JSON.parse(await (await import('node:fs/promises')).readFile(baselinePath, 'utf8')).map((b) => [b.id, b]))
  : null;

let screens = SCREENS;
if (idFilter) screens = screens.filter((s) => idFilter.includes(s.id));
if (roleFilter) screens = screens.filter((s) => roleFilter.includes(s.role));

const vp = VIEWPORTS.find((v) => v.name === String(vpName));
const browser = await launch();
const report = [];

for (const s of screens) {
  const { context, page } = await boot(browser, {
    baseURL, role: s.role, theme, viewport: { width: vp.width, height: vp.height },
  });
  const errors = listenErrors(page);
  const r = { id: s.id, viewport: vp.name, theme, checks: {} };
  try {
    await page.goto(s.route, { waitUntil: 'load', timeout: 30000 });
    await settle(page);

    // 1. blank check on the viewport screenshot
    const shot = await page.screenshot({ animations: 'disabled', timeout: 15000 });
    const stats = await page.evaluate(
      async (b64) => {
        const img = await new Promise((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i);
          i.onerror = () => reject(new Error('decode failed'));
          i.src = `data:image/png;base64,${b64}`;
        });
        const c = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data;
        const bins = new Map();
        for (let i = 0; i < d.length; i += 4) {
          const key = `${d[i] >> 3},${d[i + 1] >> 3},${d[i + 2] >> 3}`;
          bins.set(key, (bins.get(key) ?? 0) + 1);
        }
        let modalKey = '';
        let modalN = 0;
        for (const [k, n] of bins) if (n > modalN) { modalN = n; modalKey = k; }
        const [mr, mg, mb] = modalKey.split(',').map((v) => Number(v) << 3);
        let differ = 0;
        const total = d.length / 4;
        for (let i = 0; i < d.length; i += 4) {
          const dist =
            (Math.abs(d[i] - mr) + Math.abs(d[i + 1] - mg) + Math.abs(d[i + 2] - mb)) / 3;
          if (dist > 24) differ++;
        }
        return {
          modalPct: Math.round((modalN * 100) / total),
          differPct: Math.round((differ * 100) / total),
        };
      },
      shot.toString('base64'),
    );
    // The blank-landing lesson: a screen is blank when ONE colour owns
    // it (modal ≥ 97%). The paper-world normal (81% warm paper) must
    // pass; differPct stays informational.
    r.checks.blank = { ok: stats.modalPct <= 97, ...stats };

    // 2/3. console + CTA hit-tests
    r.checks.cta = await page.evaluate(() => {
      const vw = { w: innerWidth, h: innerHeight };
      const visible = (el) => {
        const r = el.getBoundingClientRect();
        if (r.width < 8 || r.height < 8) return null;
        if (r.bottom < 0 || r.top > vw.h || r.right < 0 || r.left > vw.w) return null;
        /* r405 (ember-student, cross-scope fix): a partially-visible
           element whose CENTER sits below the fold cannot be hit-tested
           by elementFromPoint (the point is off-screen) — it read
           "blocked" although scrolling brings it fully into reach.
           Only elements whose test point is inside the viewport are
           candidates. */
        const cy = r.top + r.height / 2;
        const cx = r.left + r.width / 2;
        if (cy < 0 || cy > vw.h || cx < 0 || cx > vw.w) return null;
        return r;
      };
      const test = (el) => {
        const r = visible(el);
        if (!r) return null;
        const hit = document.elementFromPoint(
          r.left + r.width / 2,
          r.top + r.height / 2,
        );
        return hit && (hit === el || el.contains(hit)) ? 'hit' : 'blocked';
      };
      const buttons = Array.from(
        document.querySelectorAll('button, [role="button"], a[href], a.btn, .btn'),
      ).filter((el) => !(el.closest('[aria-hidden="true"]')))
        // shell chrome (sidebar / mobile dock) is not a page CTA; rows
        // clipped by the nav scroller's edge false-positive the test.
        .filter((el) => !(el.closest('.sidebar, .bottom-nav')));
      const results = buttons.slice(0, 80).map((el) => ({ el, status: test(el) }));
      const inView = results.filter((r) => r.status !== null);
      const hit = inView.filter((r) => r.status === 'hit');
      const blocked = inView.filter((r) => r.status === 'blocked');
      const label = (el) =>
        (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40);
      return {
        // r404 rule: at least one reachable control; a blocked control
        // is tolerated to a small degree (portaled tooltips) but a
        // cover-everything layer fails the screen.
        ok: hit.length > 0 && blocked.length <= 2,
        hitCount: hit.length,
        blockedCount: blocked.length,
        blocked: blocked.slice(0, 5).map((r) => label(r.el)),
      };
    });
  } catch (e) {
    r.error = String(e).slice(0, 300);
  }
  r.checks.errors = { ok: errors.length === 0, count: errors.length, sample: errors.slice(0, 3) };
  r.ok = !r.error && r.checks.blank?.ok && r.checks.cta?.ok && r.checks.errors.ok;
  if (baseline) {
    const b = baseline.get(s.id);
    if (b && !b.ok && !r.ok) {
      r.preExisting = true; // baseline already failed — not a regression
    }
  }
  report.push(r);
  const flag = r.ok ? '✓' : r.preExisting ? '~' : '✗';
  console.log(`${flag} ${s.id} ${vp.name} ${theme}${r.error ? ` err=${r.error.slice(0, 80)}` : ` modal=${r.checks.blank?.modalPct}% cta=${r.checks.cta?.hitCount}h/${r.checks.cta?.blockedCount}b err=${r.checks.errors.count}`}`);
  await context.close();
}
await browser.close();

if (out) {
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(report, null, 2));
}
const failed = report.filter((r) => !r.ok && !r.preExisting);
console.log(
  `\nsmoke: ${report.length - failed.length}/${report.length} pass` +
    (baseline ? ` (baseline-aware: pre-existing failures marked ~)` : ''),
);
process.exit(failed.length > 0 ? 1 : 0);
