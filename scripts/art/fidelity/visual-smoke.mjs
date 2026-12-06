import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';

const baseURL = process.env.R397_BASE_URL || 'http://127.0.0.1:5317';
const evidenceDir = process.env.R397_EVIDENCE_DIR || `${process.env.HOME}/ulara-evidence/r397/shots`;
const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

await mkdir(evidenceDir, { recursive: true });

function countClusters(png) {
  const buckets = new Set();
  for (let y = 0; y < png.height; y += 12) {
    for (let x = 0; x < png.width; x += 12) {
      const offset = (png.width * y + x) << 2;
      const r = png.data[offset];
      const g = png.data[offset + 1];
      const b = png.data[offset + 2];
      buckets.add(`${Math.round(r / 32)}:${Math.round(g / 32)}:${Math.round(b / 32)}`);
    }
  }
  return buckets.size;
}

function differsFromModal(png) {
  const offset = (png.width * 50 + 50) << 2;
  const modal = [png.data[offset], png.data[offset + 1], png.data[offset + 2]];
  let differing = 0;
  let sampled = 0;

  for (let y = 0; y < png.height; y += 8) {
    for (let x = 0; x < png.width; x += 8) {
      const sample = (png.width * y + x) << 2;
      const delta = Math.abs(png.data[sample] - modal[0])
        + Math.abs(png.data[sample + 1] - modal[1])
        + Math.abs(png.data[sample + 2] - modal[2]);
      if (delta > 24) differing += 1;
      sampled += 1;
    }
  }
  return differing / sampled;
}

const browser = await chromium.launch({ headless: true });
let failed = false;

for (const viewport of viewports) {
  const page = await browser.newPage({ viewport });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto(`${baseURL}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(8000);
  await page.waitForSelector('.exp-root', { timeout: 15000 });

  const path = `${evidenceDir}/visual-smoke-${viewport.name}-${viewport.width}x${viewport.height}.png`;
  const shot = await page.screenshot({ path });
  const png = PNG.sync.read(shot);
  const hitTargets = await page.evaluate(() => {
    const hit = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return { exists: false, hit: false };
      const box = element.getBoundingClientRect();
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return { exists: true, hit: Boolean(top && element.contains(top)) };
    };
    const start = [...document.querySelectorAll('button')]
      .find((element) => element.textContent?.includes('ابدأ'));
    let startHit = { exists: false, hit: false };
    if (start) {
      const box = start.getBoundingClientRect();
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      startHit = { exists: true, hit: Boolean(top && start.contains(top)) };
    }
    return {
      register: hit('.exp-header a[href*="register"]'),
      start: startHit,
      auth: hit('.exp-header a[href="/auth"]'),
    };
  });
  const visibleText = await page.locator('.exp-root').isVisible();
  const differing = differsFromModal(png);
  const clusters = countClusters(png);
  const ok = differing >= 0.03
    && clusters >= 4
    && visibleText
    && pageErrors.length === 0
    && Object.values(hitTargets).every((target) => !target.exists || target.hit);

  console.log(JSON.stringify({
    viewport: viewport.name,
    differsFromModal: differing,
    clusters,
    visibleText,
    hitTargets,
    pageErrors,
    ok,
  }));

  if (!ok) failed = true;
  await page.close();
}

await browser.close();
process.exitCode = failed ? 1 : 0;
