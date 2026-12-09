/**
 * r404 motion-strip — record a 1–2s interaction as an 8–12 frame
 * filmstrip + a getAnimations() inventory, so a wave's motion is
 * reviewable in the PR without video.
 *
 *   npx tsx scripts/art/r404/motion-strip.mjs \
 *     --id student-dashboard --role STUDENT --action hover \
 *     --target ".nav-item.on" [--viewport 1440] [--theme light] \
 *     [--out ../../art/r404/motion] [--frames 10]
 *
 * actions: hover · press · route --nav ".nav-item:nth-child(3)" ·
 * open --target "selector" (click). Output:
 * <out>/<id>.<action>.<viewport>.<theme>.png (the strip) + .json
 * (animations: name/effect/duration at capture time).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { launch, boot, settle } from './lib.mjs';
import { SCREENS, VIEWPORTS } from './screens.mjs';

function arg(name, fallback = undefined) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}

const id = arg('id', 'student-dashboard');
const role = arg('role', 'STUDENT');
const action = arg('action', 'hover');
const target = arg('target');
const navSel = arg('nav', '.nav-item');
const theme = arg('theme', 'light');
const frames = Number(arg('frames', 10));
const baseURL = arg('base-url', 'http://localhost:5173');
const out = path.resolve(arg('out', 'art/r404/motion'));
const vp = VIEWPORTS.find((v) => v.name === String(arg('viewport', '1440')));

const screen = SCREENS.find((s) => s.id === id) ?? { route: '/student/dashboard' };

const browser = await launch();
const { context, page } = await boot(browser, {
  baseURL, role, theme, viewport: { width: vp.width, height: vp.height },
});
await page.goto(screen.route, { waitUntil: 'load', timeout: 30000 });
await settle(page, { extra: 300 });

// Fire the interaction, then sweep frames (~110ms apart).
const shots = [];
const snap = () => shots.push(page.screenshot({ timeout: 8000 }).catch(() => null));

const el = target ? page.locator(target).first() : null;
if (action === 'hover' && el) {
  await el.hover();
} else if (action === 'press' && el) {
  await el.hover();
  void page.mouse.down();
} else if (action === 'open' && el) {
  await el.click().catch(() => undefined);
} else if (action === 'route') {
  await page.locator(navSel).first().click().catch(() => undefined);
}
await snap();
for (let i = 1; i < frames; i++) {
  await page.waitForTimeout(110);
  await snap();
}
if (action === 'press') void page.mouse.up();

const animations = await page.evaluate(() =>
  document
    .getAnimations()
    .slice(0, 24)
    .map((a) => {
      const effect = a.effect;
      const timing = effect?.getTiming?.() ?? {};
      const targetEl = effect?.target;
      return {
        kind: a instanceof CSSAnimation ? 'css-animation'
          : a instanceof CSSTransition ? 'css-transition' : 'waapi',
        name:
          a.transitionProperty ??
          a.animationName ??
          (a.id || ''),
        property: effect?.getKeyframes?.().map((k) => k.transform ?? k.opacity ?? '').filter(Boolean)[0] ?? '',
        duration: timing.duration,
        easing: timing.easing,
        target: targetEl ? (targetEl.className?.toString?.().slice(0, 60) || targetEl.tagName) : '',
      };
    }),
);

await context.close();
await browser.close();

// Compose the strip 5×N on a canvas page (no native image deps).
const valid = (await Promise.all(shots)).filter(Boolean);
const composeBrowser = await launch();
const composePage = await composeBrowser.newPage();
await composePage.goto('about:blank');
const stripPath = path.join(out, `${id}.${action}.${vp.name}.${theme}.png`);
const stripB64 = await composePage.evaluate(
  async ([b64s, cols]) => {
    const load = (src) => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('decode'));
      img.src = `data:image/png;base64,${src}`;
    });
    const imgs = await Promise.all(b64s.map(load));
    const w = imgs[0].naturalWidth / 2;
    const h = imgs[0].naturalHeight / 2;
    const rows = Math.ceil(imgs.length / cols);
    const c = document.createElement('canvas');
    c.width = w * cols;
    c.height = h * rows;
    const x = c.getContext('2d');
    imgs.forEach((img, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      x.drawImage(img, col * w, row * h, w, h);
    });
    return c.toDataURL('image/png').split(',')[1];
  },
  [valid.map((b) => b.toString('base64')), 5],
);
await composeBrowser.close();

await mkdir(out, { recursive: true });
await writeFile(stripPath, Buffer.from(stripB64, 'base64'));
const metaPath = stripPath.replace(/\.png$/, '.json');
await writeFile(metaPath, JSON.stringify({ id, action, target, animations }, null, 2));
console.log(`motion-strip: ${stripPath} · ${animations.length} animations @capture`);
