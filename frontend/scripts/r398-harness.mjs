/**
 * r398 harness — the matching evidence runner (ANDREW-MATCH.md §8, lane L4).
 *
 * Serves the production build (vite preview), walks `/` as a guest, and
 * produces the acceptance evidence:
 *   · a full page + per-band shots (the §3 map's 15 bands) at 1440 and 390;
 *   · zero console errors, zero page errors, zero failed/4xx+ requests;
 *   · no horizontal overflow at 390 / 768 / 1440;
 *   · prefers-reduced-motion: the whole page shown, no pinning, no motion;
 *   · the funnel doors as rendered: 5 register + 5 login + header «ابدأ»;
 *   · axe: zero serious/critical at 1440/390 × light/dark;
 *   · the 26-item structural checklist, measured from computed styles.
 *
 * Evidence dir: $EVIDENCE_DIR or ~/ulara-evidence/r398 (shots/ + reports/).
 * Run after `npm run build`:  node scripts/r398-harness.mjs
 * Exit code 0 only when every gate passes.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';

const FRONTEND = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT =
  process.env.EVIDENCE_DIR ||
  path.join(process.env.HOME || process.env.USERPROFILE || '', 'ulara-evidence', 'r398');
const PORT = 4318;
const BASE = `http://127.0.0.1:${PORT}/`;
/* the workspace hoists deps — resolve through Node, not a hardcoded seat */
const AXE_SRC = createRequire(path.join(FRONTEND, 'package.json')).resolve('axe-core/axe.min.js');

const THEMES = ['light', 'dark'];
const VIEWPORTS = [
  { w: 1440, h: 900 },
  { w: 390, h: 844 },
];
const OVERFLOW_VIEWPORTS = [390, 768, 1440];

/* the 26-item structural checklist (plan §8-3 + V5 live ground map):
 * ground, font, size,
 * tracking, radius, padding, color, margin, motion — each measured from
 * computed styles at 1440. Values from docs/r398/ANDREW-MATCH.md §1/§4. */
const CHECKS = [
  ['ground/beige-01', `getComputedStyle(document.querySelector('.andrew-root')).backgroundColor`, 'rgb(233, 231, 228)'],
  ['ink/wordmark-colour', `getComputedStyle(document.querySelector('.andrew-wordmark')).color`, 'rgb(22, 30, 46)'],
  ['direction/rtl', `getComputedStyle(document.querySelector('.andrew-root')).direction`, 'rtl'],
  ['font/sans-stack', `getComputedStyle(document.querySelector('.andrew-root')).fontFamily.includes('IBM Plex Sans Arabic')`, 'true'],
  ['font/serif-display', `getComputedStyle(document.querySelector('.andrew-display')).fontFamily.includes('Amiri')`, 'true'],
  ['size/unit-1px', `getComputedStyle(document.querySelector('.andrew-root')).fontSize`, '16px'],
  ['size/display-124', `getComputedStyle(document.querySelector('.andrew-display')).fontSize`, '124px'],
  ['size/lede-26', `getComputedStyle(document.querySelector('.andrew-hero-lede')).fontSize`, '26px'],
  ['size/eyebrow-12', `getComputedStyle(document.querySelector('.andrew-hero .andrew-eyebrow')).fontSize`, '12px'],
  ['tracking/eyebrow-0.14em', `getComputedStyle(document.querySelector('.andrew-hero .andrew-eyebrow')).letterSpacing`, '1.68px'],
  ['radius/pill-3', `getComputedStyle(document.querySelector('.andrew-header .andrew-pill')).borderRadius`, '3px'],
  ['radius/card-17', `getComputedStyle(document.querySelector('.andrew-tier')).borderRadius`, '17px'],
  ['padding/band-inline-40', `getComputedStyle(document.querySelector('.andrew-hero')).paddingInline`, '40px'],
  ['padding/tier-34', `getComputedStyle(document.querySelector('.andrew-tier')).paddingInline`, '34px'],
  ['colour/pill-fill', `getComputedStyle(document.querySelector('.andrew-header a.andrew-pill:not(.andrew-pill--ghost)')).backgroundColor`, 'rgb(22, 30, 46)'],
  ['colour/tan-band', `getComputedStyle(document.querySelector('.andrew-tiers')).backgroundColor`, 'rgb(173, 131, 93)'],
  ['colour/tier-pill', `getComputedStyle(document.querySelector('.andrew-tiers .andrew-pill')).backgroundColor`, 'rgb(255, 255, 255)'],
  ['colour/footer-olive', `getComputedStyle(document.querySelector('.andrew-footer')).backgroundColor`, 'rgb(145, 147, 117)'],
  ['colour/night-hero', `getComputedStyle(document.querySelector('.andrew-hero')).backgroundColor`, 'rgb(2, 10, 29)'],
  ['colour/olive-selection', `getComputedStyle(document.querySelector('.andrew-tier[aria-checked="true"]')).borderColor.includes('145, 147, 117')`, 'true'],
  ['margin/faq-more-40', `getComputedStyle(document.querySelector('.andrew-faq-more')).marginTop`, '40px'],
  ['size/steps-num-120', `getComputedStyle(document.querySelector('.andrew-steps-num')).fontSize`, '120px'],
  ['size/marquee-76', `getComputedStyle(document.querySelector('.andrew-marqueeband-line')).fontSize`, '76px'],
  ['size/footer-mark-220', `getComputedStyle(document.querySelector('.andrew-footer-mark')).fontSize`, '220px'],
  ['motion/reveal-700ms', `getComputedStyle(document.querySelector('.andrew-reveal')).transitionDuration`, '0.7s, 0.7s'],
  ['motion/reveal-ease', `getComputedStyle(document.querySelector('.andrew-reveal')).transitionTimingFunction.includes('0.23, 1, 0.32, 1')`, 'true'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* the silky scroll (Lenis) glides toward its target and the chrome's
   colour flip rides a 400ms transition — every measurement waits until
   the window rests for ~14 frames plus one transition beat, so the
   evidence is always read on a settled page */
async function settle(page, y = null) {
  if (y !== null) await page.evaluate((top) => window.scrollTo(0, top), y);
  await page.evaluate(
    () =>
      new Promise((res) => {
        const t0 = Date.now();
        let last = window.scrollY;
        let same = 0;
        const id = setInterval(() => {
          const cur = window.scrollY;
          if (Math.abs(cur - last) < 0.5) same += 1;
          else same = 0;
          last = cur;
          if (same >= 14 || Date.now() - t0 > 2500) {
            clearInterval(id);
            res();
          }
        }, 16);
      }),
  );
  await sleep(620); /* the chrome flip + the slide fades (500ms) land */
}

async function waitPreview() {
  for (let i = 0; i < 120; i += 1) {
    try {
      const res = await fetch(BASE);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('vite preview did not come up on ' + BASE);
}

async function fullScroll(page) {
  await page.evaluate(async () => {
    const total = document.documentElement.scrollHeight;
    const step = Math.max(300, Math.floor(window.innerHeight * 0.5));
    for (let y = 0; y <= total; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    window.scrollTo(0, 0);
  });
  await settle(page);
}

async function openPage(browser, { w, h }, theme, reduced = false) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await context.addInitScript((mode) => {
    window.localStorage.setItem('ulara-theme', JSON.stringify({ state: { mode, modeUpdatedAt: 0 }, version: 2 }));
  }, theme);
  const page = await context.newPage();
  const problems = [];
  page.on('console', (msg) => { if (msg.type() === 'error') problems.push(`console: ${msg.text()}`); });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
  page.on('requestfailed', (req) => problems.push(`requestfailed: ${req.url()} — ${req.failure()?.errorText}`));
  page.on('response', (res) => { if (res.status() >= 400) problems.push(`http ${res.status()}: ${res.url()}`); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  /* the loader is genuinely HIDDEN once done (opacity/visibility) — wait
     for the attribute, not for visibility */
  await page.waitForSelector(".andrew-loader[data-done='true']", { state: 'attached', timeout: 15000 });
  await sleep(900); /* the loader's 700ms exit + font settle */
  return { context, page, problems };
}

async function runAxe(page) {
  await page.addScriptTag({ path: AXE_SRC });
  return page.evaluate(() =>
    window.axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      resultTypes: ['violations'],
    }),
  );
}

async function main() {
  mkdirSync(path.join(OUT, 'shots'), { recursive: true });
  mkdirSync(path.join(OUT, 'reports'), { recursive: true });

  const server = spawn(
    process.execPath,
    [path.join(FRONTEND, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    {
      cwd: FRONTEND,
      stdio: ['ignore', 'inherit', 'inherit'],
      detached: true,
    },
  );
  server.on('exit', (code) => {
    if (code !== 0 && code !== null) console.error(`(vite preview exited with ${code})`);
  });
  const browser = await chromium.launch();
  const report = { gates: {}, problems: {}, axe: {}, overflow: {}, funnel: {}, shots: [] };
  let failed = false;
  const fail = (msg) => { failed = true; console.error('✗', msg); };

  try {
    await waitPreview();

    /* ── the two full widths × two themes: errors, axe, overflow, funnel ── */
    for (const { w, h } of VIEWPORTS) {
      for (const theme of THEMES) {
        const { context, page, problems } = await openPage(browser, { w, h }, theme);
        const key = `${w}-${theme}`;
        await fullScroll(page);

        report.problems[key] = problems;
        if (problems.length) fail(`${key}: ${problems.length} console/network problem(s)`);

        const violations = (await runAxe(page)).violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical');
        report.axe[key] = violations.map((v) => {
          const targets = v.nodes.map((n) => (Array.isArray(n.target) ? n.target.join(' ') : String(n.target))).join(' | ');
          return `${v.id} → ${targets.slice(0, 160)}`;
        });
        if (violations.length) fail(`${key}: axe serious/critical → ${report.axe[key].join(', ')}`);

        const overflow = await page.evaluate(() => ({
          doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          body: document.body.scrollWidth - document.body.clientWidth,
        }));
        report.overflow[key] = overflow;
        if (overflow.doc > 0 || overflow.body > 0) fail(`${key}: horizontal overflow ${overflow.doc}/${overflow.body}px`);

        if (w === 1440) {
          report.funnel[key] = await page.evaluate(() => ({
            register: document.querySelectorAll('a[href="/auth/register"]').length,
            login: document.querySelectorAll('a[href="/auth"]').length,
            headerStart: !!Array.from(document.querySelectorAll('.andrew-header a')).find((a) => a.textContent.includes('ابدأ') && a.getAttribute('href') === '/auth/register'),
          }));
        }
        await context.close();
      }
    }

    if (report.funnel['1440-light']) {
      const f = report.funnel['1440-light'];
      if (f.register !== 5 || f.login !== 5 || !f.headerStart) {
        fail(`funnel: register=${f.register} login=${f.login} headerStart=${f.headerStart} (law: 5 + 5 + «ابدأ»)`);
      } else {
        console.log('✓ funnel doors: 5 register + 5 login + header «ابدأ»');
      }
    }

    /* overflow also at the 768 middle */
    {
      const { context, page } = await openPage(browser, { w: 768, h: 1024 }, 'light');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      report.overflow['768-light'] = { doc: overflow };
      if (overflow > 0) fail(`768: horizontal overflow ${overflow}px`);
      await context.close();
    }

    /* ── the band shots at both widths (light) ── */
    for (const { w, h } of VIEWPORTS) {
      const { context, page } = await openPage(browser, { w, h }, 'light');
      const tag = `${w}`;
      const shot = async (locator, name) => {
        const p = path.join(OUT, 'shots', `${name}-${tag}.png`);
        await locator.screenshot({ path: p, animations: 'disabled' });
        report.shots.push(path.relative(OUT, p));
      };

      /* 01 loader — a fresh load, caught mid-beat */
      await page.reload({ waitUntil: 'domcontentloaded' });
      await sleep(180);
      await page.screenshot({ path: path.join(OUT, 'shots', `01-loader-${tag}.png`), animations: 'disabled' });
      report.shots.push(`shots/01-loader-${tag}.png`);
      await page.waitForSelector(".andrew-loader[data-done='true']", { state: 'attached' });
      await sleep(900);

      /* 02 header + 03 hero */
      await settle(page, 0);
      await shot(page.locator('.andrew-header'), '02-header');
      await shot(page.locator('.andrew-hero'), '03-hero');

      /* 04 marquee (dark divider) */
      await page.locator('.andrew-marqueeband').scrollIntoViewIfNeeded();
      await settle(page);
      await shot(page.locator('.andrew-marqueeband'), '04-marquee');

      /* 05/06 the split rows: الحياة الجامعية / التبادل الدولي */
      const rows = page.locator('.andrew-splitband-row');
      await rows.nth(0).scrollIntoViewIfNeeded();
      await settle(page);
      await shot(rows.nth(0), '05-life');
      await rows.nth(1).scrollIntoViewIfNeeded();
      await settle(page);
      await shot(rows.nth(1), '06-travel');

      /* 07-09 the pinned scene: steps 01 / 04 / 07 */
      const stepState = async (i) => {
        await page.evaluate((idx) => {
          const track = document.querySelector('.andrew-steps-track');
          const r = track.getBoundingClientRect();
          const top = window.scrollY + r.top;
          const total = track.offsetHeight - window.innerHeight;
          /* the +0.99 lands inside the (idx+1)-th seventh — a bare idx/7
             sits exactly on the boundary and the rAF walk floors it to
             the previous step */
          window.scrollTo(0, top + (total * (idx + 0.99)) / 7);
        }, i);
        await settle(page);
        await page.screenshot({ path: path.join(OUT, 'shots', `07-steps-${String(i + 1).padStart(2, '0')}-${tag}.png`), animations: 'disabled' });
        report.shots.push(`shots/07-steps-${String(i + 1).padStart(2, '0')}-${tag}.png`);
      };
      await stepState(0);
      await stepState(3);
      await stepState(6);

      /* 10 dock labels (desktop only — ≤1023px the dock retires by design;
         the phone carries its compact header instead) */
      if (w === 1440) {
        await page.evaluate(() => document.getElementById('life').scrollIntoView({ block: 'center' }));
        await settle(page);
        await shot(page.locator('.andrew-dock'), '10-dock');
      } else {
        await page.evaluate(() => document.getElementById('life').scrollIntoView({ block: 'center' }));
        await settle(page);
        await shot(page.locator('.andrew-header'), '10-header-mobile');
      }

      /* 11/12 tiers + a selection change */
      await page.locator('#tiers').scrollIntoViewIfNeeded();
      await settle(page);
      await shot(page.locator('#tiers'), '11-tiers');
      await page.locator('.andrew-tier').nth(2).click();
      await settle(page);
      await shot(page.locator('#tiers'), '12-tiers-selected');
      await page.locator('.andrew-tier').nth(0).click();

      /* 13/14 faq + a tab switch */
      await page.locator('#faq').scrollIntoViewIfNeeded();
      await settle(page);
      await shot(page.locator('#faq'), '13-faq');
      await page.locator('.andrew-faq-tab').nth(1).click();
      await sleep(350);
      await shot(page.locator('#faq'), '14-faq-tab2');

      /* 15 footer (the fairway close) */
      await page.locator('#foot').scrollIntoViewIfNeeded();
      await settle(page);
      await shot(page.locator('#foot'), '15-footer');

      /* bonus: the MENU drawer */
      await settle(page, 0);
      await page.getByRole('button', { name: 'القائمة' }).click();
      await sleep(500);
      await page.screenshot({ path: path.join(OUT, 'shots', `16-menu-${tag}.png`), animations: 'disabled' });
      report.shots.push(`shots/16-menu-${tag}.png`);

      /* the full page, light */
      await page.keyboard.press('Escape');
      await sleep(400);
      await fullScroll(page);
      await page.screenshot({ path: path.join(OUT, 'shots', `full-${tag}.png`), fullPage: true, animations: 'disabled' });
      report.shots.push(`shots/full-${tag}.png`);

      await context.close();
    }

    /* dark full pages (the theme rides the app store; the ground is the surface's own) */
    for (const { w, h } of VIEWPORTS) {
      const { context, page } = await openPage(browser, { w, h }, 'dark');
      await fullScroll(page);
      await page.screenshot({ path: path.join(OUT, 'shots', `full-${w}-dark.png`), fullPage: true, animations: 'disabled' });
      report.shots.push(`shots/full-${w}-dark.png`);
      await context.close();
    }

    /* ── reduced motion: the full page, no pinning, no motion ── */
    {
      const { context, page } = await openPage(browser, { w: 1440, h: 900 }, 'light', true);
      const rm = await page.evaluate(() => {
        const track = document.querySelector('.andrew-steps-track');
        const reveal = document.querySelector('.andrew-reveal');
        return {
          trackHeight: track.offsetHeight,
          trackAuto: getComputedStyle(track).height === 'auto' || track.offsetHeight < window.innerHeight * 1.2,
          revealOpacity: getComputedStyle(reveal).opacity,
          revealDuration: getComputedStyle(reveal).transitionDuration,
        };
      });
      report.gates.reducedMotion = rm;
      if (rm.revealOpacity !== '1') fail(`reduced motion: reveal hidden (opacity ${rm.revealOpacity})`);
      if (parseFloat(rm.revealDuration) > 0.01) fail(`reduced motion: reveal still animated (${rm.revealDuration})`);
      if (!rm.trackAuto) fail(`reduced motion: the 700svh pin survived (${rm.trackHeight}px)`);
      await page.screenshot({ path: path.join(OUT, 'shots', 'full-1440-reduced-motion.png'), fullPage: true });
      report.shots.push('shots/full-1440-reduced-motion.png');
      await context.close();
    }

    /* ── the 24-item checklist ── */
    {
      const { context, page } = await openPage(browser, { w: 1440, h: 900 }, 'light');
      /* the steps numeral only mounts in the pinned scene — wake it first */
      await fullScroll(page);
      const results = [];
      for (const [name, expr, expected] of CHECKS) {
        let actual;
        try {
          actual = await page.evaluate(expr);
        } catch (err) {
          actual = `ERROR: ${err.message}`;
        }
        results.push({ name, expected, actual, pass: String(actual) === String(expected) });
      }
      report.gates.checklist = results;
      const bad = results.filter((r) => !r.pass);
      if (bad.length) fail(`checklist: ${bad.length}/26 off → ${bad.map((b) => b.name).join(', ')}`);
      writeFileSync(
        path.join(OUT, 'reports', 'checklist-26.json'),
        JSON.stringify(results, null, 2),
      );
      await context.close();
    }
  } finally {
    await browser.close();
    try {
      process.kill(-server.pid);
    } catch { /* already gone */ }
  }

  writeFileSync(path.join(OUT, 'reports', 'harness.json'), JSON.stringify(report, null, 2));
  const shots = report.shots.length;
  if (failed) {
    console.error(`r398 harness: FAILED — evidence in ${OUT} (${shots} shots)`);
    process.exit(1);
  }
  console.log(`r398 harness: ALL GATES GREEN — ${shots} shots, evidence in ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
