/** lane3-paper.mjs — render the three paper documents standalone with
 *  realistic mock data, screenshot the preview + export print PDFs at
 *  A4 and Letter for QA. Runs against a tiny vite build of a harness
 *  entry (scripts/world/paper-harness/) so the real CSS applies. */
import { chromium } from '@playwright/test';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { build } from 'vite';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const FE = resolve(ROOT, 'frontend');
const OUT = resolve(ROOT, 'docs/world/lane3/census');
mkdirSync(OUT, { recursive: true });

/* Build the harness page (one entry, real component imports). */
await build({
  root: FE,
  configFile: resolve(FE, 'vite.config.ts'),
  build: {
    outDir: resolve(OUT, '_paper-dist'),
    emptyOutDir: true,
    rollupOptions: { input: resolve(FE, "paper-harness/index.html") },
  },
  logLevel: 'error',
  base: './',
});

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1120, height: 900 }, locale: 'ar-LY' });
await page.goto('http://localhost:8899/paper-harness/index.html', { waitUntil: 'networkidle' });
/* the repo's async-css boot: vite tags the stylesheet link media="print"
 * (frontend/index.html's inline boot flips it in the real app); the bare
 * harness flips it here so the sheet applies on screen. */
await page.evaluate(() => {
  for (const L of document.querySelectorAll('link[data-ula-async-css]')) L.setAttribute('media', 'all');
});
await page.waitForTimeout(600);

/* screenshot each doc's screen preview */
for (const id of ['cert', 'transcript', 'schedule']) {
  const el = page.locator(`#host-${id} article`);
  await el.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await el.screenshot({ path: resolve(OUT, `paper-${id}-screen.png`) });
  console.log(`screen: paper-${id}-screen.png`);
}

/* print PDFs at A4 + Letter (the print contract: only the paper) */
const pdf = (fmt) => page.pdf({
  path: resolve(OUT, `paper-all-${fmt}.pdf`),
  format: fmt,
  printBackground: true,
  margin: { top: '10mm', bottom: '10mm', left: '8mm', right: '8mm' },
});
await pdf('A4');
await pdf('Letter');
console.log('pdf: paper-all-A4.pdf + paper-all-Letter.pdf');

await browser.close();
console.log('DONE');
