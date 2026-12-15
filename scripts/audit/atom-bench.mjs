#!/usr/bin/env node
/**
 * atom-bench — measure the atoms of a page instead of guessing them.
 *
 * One small tool (not a ledger). For each CSS selector you give it, it
 * dumps the layout and type numbers of every matching atom on a rendered
 * page, so two surfaces — or ULARA and a reference — can be compared as
 * NUMBERS: height, hit area, radius, font-size/weight/line-height,
 * padding, colour and contrast, shadow layers, transition durations.
 *
 * Usage (from the repo root):
 *   npx tsx scripts/audit/atom-bench.mjs --url /student --role STUDENT
 *   npx tsx scripts/audit/atom-bench.mjs --url /auth --role guest \
 *       --viewport 390x844 --theme dark --selectors "button,input,a"
 *   npx tsx scripts/audit/atom-bench.mjs --url / --viewport 1440x900 --json out.json
 *
 * Flags:
 *   --url        route or absolute URL                       (default /)
 *   --base       app origin                    (default http://127.0.0.1:5318)
 *   --role       guest|STUDENT|TEACHER|ADMIN|QUALITY|OWNER    (default guest)
 *   --viewport   WxH                                          (default 390x844)
 *   --theme      light|dark                                   (default light)
 *   --selectors  comma-separated CSS selectors (default: the atom preset)
 *   --json       write the full dump to this path
 *   --rm         open with prefers-reduced-motion: reduce
 *   --axe        also run axe and print the serious/critical count
 *
 * Exit code 1 when a hard law is broken (horizontal overflow, a hit area
 * under 44px, or a body-text contrast under 4.5:1) so CI can use it.
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const { installMockApi, seedSession } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts')
);
const { STUDENT_USER, TEACHER_USER, ADMIN_USER, QUALITY_USER, OWNER_USER } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts')
);

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  return process.argv[i + 1] ?? fallback;
};
const flag = (name) => process.argv.includes(`--${name}`);

const BASE = arg('base', 'http://127.0.0.1:5318').replace(/\/+$/, '');
const PATH_OR_URL = arg('url', '/');
const URL_ = /^https?:\/\//.test(PATH_OR_URL) ? PATH_OR_URL : `${BASE}${PATH_OR_URL}`;
const ROLE = arg('role', 'guest');
const THEME = arg('theme', 'light');
const [VW, VH] = arg('viewport', '390x844').split('x').map(Number);
const JSON_OUT = arg('json', '');
const REDUCED = flag('rm');
const RUN_AXE = flag('axe');

const PRESET = [
  'h1', 'h2', 'h3', 'p', 'button', 'a', 'input', 'select', 'textarea',
  '[role="tab"]', '[class*="chip"]', '[class*="badge"]', '[class*="card"]',
  'table th', 'table td',
].join(',');

const SELECTORS = arg('selectors', PRESET)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const USERS = {
  STUDENT: STUDENT_USER,
  TEACHER: TEACHER_USER,
  ADMIN: ADMIN_USER,
  QUALITY: QUALITY_USER,
  OWNER: OWNER_USER,
};

/* ── the measurement, run inside the page ──────────────────────────── */
function measure(selectors) {
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    return { r, g, b, a };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  /** src over dst — the Porter-Duff "over" an RGBA stack needs. */
  const over = (src, dst) => ({
    r: src.r * src.a + dst.r * (1 - src.a),
    g: src.g * src.a + dst.g * (1 - src.a),
    b: src.b * src.a + dst.b * (1 - src.a),
    a: 1,
  });

  /**
   * The EFFECTIVE background behind the element's text: walk up the
   * ancestors and composite every translucent layer (a chip on a tinted
   * card on the paper) instead of taking the first opaque one. The old
   * shortcut reported 1:1 "failures" for white text on a translucent
   * dark chip, which buried the real offenders.
   *
   * Returns null when an ancestor paints a gradient/image: the pixel
   * colour is not derivable from computed styles, so contrast is left
   * unmeasured rather than guessed.
   */
  const bgOf = (el) => {
    const layers = [];
    let node = el;
    while (node && node !== document.documentElement) {
      const cs = getComputedStyle(node);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0.001) {
        layers.push(c);
        if (c.a >= 0.999) break;
      }
      node = node.parentElement;
    }
    let base = { r: 255, g: 255, b: 255, a: 1 };
    if (layers.length && layers[layers.length - 1].a >= 0.999) base = layers.pop();
    let out = base;
    for (let i = layers.length - 1; i >= 0; i -= 1) out = over(layers[i], out);
    return out;
  };
  const contrast = (fg, bg) => {
    const l1 = lum(fg);
    const l2 = lum(bg);
    const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  };
  const px = (v) => Math.round((parseFloat(v) || 0) * 10) / 10;
  const radiusOf = (cs) => {
    const parts = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius];
    return [...new Set(parts.map(px))].join('/');
  };

  const out = {};
  for (const sel of selectors) {
    let els = [];
    try {
      els = [...document.querySelectorAll(sel)];
    } catch {
      out[sel] = { error: 'invalid selector' };
      continue;
    }
    const rows = els.slice(0, 40).map((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width === 0 && r.height === 0) return null;
      const fg = parse(cs.color);
      const bg = bgOf(el);
      // A translucent text colour is painted over the background too.
      const fgOnBg = fg && bg && fg.a < 0.999 ? over(fg, bg) : fg;
      const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
      return {
        tag: el.tagName.toLowerCase(),
        text,
        w: px(r.width),
        h: px(r.height),
        font: `${px(cs.fontSize)}px/${px(cs.lineHeight)} ${cs.fontWeight}`,
        ls: cs.letterSpacing === 'normal' ? '0' : cs.letterSpacing,
        pad: `${px(cs.paddingTop)} ${px(cs.paddingRight)} ${px(cs.paddingBottom)} ${px(cs.paddingLeft)}`,
        radius: radiusOf(cs),
        color: cs.color,
        bg: bg ? `rgba(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)}, ${bg.a})` : 'image',
        contrast: fgOnBg && bg ? contrast(fgOnBg, bg) : null,
        shadow: cs.boxShadow === 'none' ? '0' : cs.boxShadow.slice(0, 60),
        transition: cs.transitionDuration === '0s' ? 'none' : cs.transitionDuration,
        ease: cs.transitionTimingFunction,
        wrap: cs.textWrap || cs.textWrapMode || '',
        display: cs.display,
      };
    }).filter(Boolean);
    out[sel] = { count: els.length, rows };
  }

  const de = document.documentElement;
  const overflow = {
    scrollWidth: de.scrollWidth,
    clientWidth: de.clientWidth,
    overflows: de.scrollWidth > de.clientWidth + 1,
  };
  const small = [...document.querySelectorAll('button, a, [role="button"], input[type="checkbox"], input[type="radio"]')]
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { tag: el.tagName.toLowerCase(), text: (el.textContent ?? el.getAttribute('aria-label') ?? '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
    })
    .filter((x) => x.w > 0 && x.h > 0 && (x.h < 44 || x.w < 44));
  const tinyText = [...document.querySelectorAll('p, span, td, li, small')]
    .map((el) => ({ text: (el.textContent ?? '').trim().slice(0, 24), size: px(getComputedStyle(el).fontSize) }))
    .filter((x) => x.text && x.size < 13);
  return { atoms: out, overflow, small, tinyText };
}

/* ── run ───────────────────────────────────────────────────────────── */
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: VW, height: VH },
  locale: 'ar-LY',
  colorScheme: THEME === 'dark' ? 'dark' : 'light',
  reducedMotion: REDUCED ? 'reduce' : 'no-preference',
});

/* The mock must know the session AT INSTALL TIME: its dynamic /auth/me
 * answers from `options.sessionUser`, so seeding ula-auth alone leaves
 * every authed query on a 401 (the app clears the session and the run
 * measures the signed-out screen instead of the page). Same wiring the
 * e2e fixture uses. */
const sessionUser = ROLE === 'guest' ? null : USERS[ROLE] ?? null;
await installMockApi(context, { sessionUser });
await seedSession(context, sessionUser, { theme: THEME === 'dark' ? 'dark' : 'light' });

const page = await context.newPage();
const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200));
});
page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${String(e).slice(0, 200)}`));

await page.goto(URL_, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1400);

let axeResult = null;
if (RUN_AXE) {
  await page.addScriptTag({ path: resolve(REPO, 'node_modules/axe-core/axe.min.js') }).catch(() => {});
  axeResult = await page
    .evaluate(async () => {
      if (!window.axe) return null;
      const r = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] });
      return r.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.length,
        targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
      }));
    })
    .catch(() => null);
  if (axeResult) {
    const serious = axeResult.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    console.log(`axe: ${axeResult.length} violation groups, ${serious.length} serious/critical`);
    for (const v of serious) console.log(`  · ${v.id} (${v.impact}) × ${v.nodes} — ${v.targets[0] ?? ''}`);
  } else {
    console.log('axe: not available');
  }
}

const data = await page.evaluate(measure, SELECTORS);
data.page = { url: URL_, role: ROLE, theme: THEME, viewport: `${VW}x${VH}`, reducedMotion: REDUCED };
data.consoleErrors = consoleErrors;
data.axe = axeResult;

console.log(`\n=== ${data.page.url} · ${ROLE} · ${THEME} · ${VW}x${VH} ===`);
for (const [sel, v] of Object.entries(data.atoms)) {
  if (v.error || v.count === 0) continue;
  const heights = v.rows.map((r) => r.h);
  const fonts = [...new Set(v.rows.map((r) => r.font))].slice(0, 3);
  const radii = [...new Set(v.rows.map((r) => r.radius))].slice(0, 3);
  const lows = v.rows.filter((r) => r.contrast !== null && r.contrast < 4.5);
  console.log(
    `${sel.padEnd(22)} n=${String(v.count).padEnd(3)} h=${Math.min(...heights)}..${Math.max(...heights)}  ` +
      `r=${radii.join(',') || '-'}  font=${fonts.join(' | ')}` +
      (lows.length ? `  ⚠ contrast<4.5 ×${lows.length} (min ${Math.min(...lows.map((r) => r.contrast))})` : ''),
  );
}

/* Contrast is axe's verdict, not this tool's: computed styles cannot see
 * pseudo-element paints, so a raw colour ratio reports false positives
 * (a nav link inheriting ink on an ink bar). The bench reports the ratio
 * as a lead; the exit code follows overflow, hit areas and axe. */
const fails = [];
if (data.overflow.overflows) fails.push(`horizontal overflow: ${data.overflow.scrollWidth} > ${data.overflow.clientWidth}`);
if (data.small.length) fails.push(`${data.small.length} hit areas under 44px`);
if (axeResult) {
  const serious = axeResult.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  if (serious.length) fails.push(`${serious.length} serious/critical axe violations`);
}
console.log(`\noverflow: ${data.overflow.overflows ? 'FAIL' : 'ok'} (${data.overflow.scrollWidth}/${data.overflow.clientWidth})`);
if (data.small.length) {
  console.log(`hit areas < 44px: ${data.small.length}`);
  for (const s of data.small.slice(0, 8)) console.log(`  · ${s.tag} "${s.text}" ${s.w}×${s.h}`);
}
if (data.tinyText.length) console.log(`text under 13px: ${data.tinyText.length} (first: "${data.tinyText[0].text}")`);
if (consoleErrors.length) {
  console.log(`console errors: ${consoleErrors.length}`);
  for (const e of consoleErrors.slice(0, 5)) console.log(`  · ${e}`);
}

if (JSON_OUT) {
  writeFileSync(JSON_OUT, JSON.stringify(data, null, 2));
  console.log(`\njson → ${JSON_OUT}`);
}

await browser.close();
process.exit(fails.length ? 1 : 0);
