/** lane3-paper-qa — build the paper harness, serve it, screenshot the
 *  three documents (screen + print PDF A4/Letter). Evidence → /tmp/shots/paper. */
import { chromium } from '@playwright/test';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { build, preview } from 'vite';

const ROOT = '/home/z/my-project/ulara';
const FE = resolve(ROOT, 'frontend');
const OUT = '/tmp/shots/paper';
mkdirSync(OUT, { recursive: true });

await build({
  root: FE,
  configFile: resolve(FE, 'vite.config.ts'),
  build: {
    outDir: '/tmp/shots/paper-dist',
    emptyOutDir: true,
    rollupOptions: { input: resolve(FE, 'paper-harness/index.html') },
  },
  logLevel: 'error',
  base: './',
});

const server = await preview({
  root: FE,
  configFile: resolve(FE, 'vite.config.ts'),
  build: { outDir: '/tmp/shots/paper-dist' },
  preview: { port: 8899, strictPort: true },
});
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1120, height: 1200 }, locale: 'ar-LY' });
await page.goto('http://localhost:8899/paper-harness/index.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);

for (const id of ['cert', 'transcript', 'schedule']) {
  const el = page.locator(`#host-${id} article`);
  await el.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await el.screenshot({ path: resolve(OUT, `paper-${id}-screen.png`) });
  console.log(`screen: paper-${id}-screen.png`);
}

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
await server.close();
console.log('DONE');
