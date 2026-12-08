import { chromium } from '@playwright/test';
import { preview } from 'vite';
const FE = '/home/z/my-project/ulara/frontend';
const server = await preview({ root: FE, configFile: FE + '/vite.config.ts', preview: { port: 8899, strictPort: true } });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1120, height: 1200 }, locale: 'ar-LY' });
page.on('pageerror', e => console.log('PAGEERROR:', String(e).slice(0,400)));
await page.goto('http://localhost:8899/paper-harness/index.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
console.log('hosts:', await page.evaluate(() => ({
  cert: !!document.querySelector('#host-cert'),
  certHtml: document.querySelector('#host-cert')?.innerHTML.slice(0,120),
  pcert: !!document.querySelector('.pcert'),
  sheets: [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.href),
})));
await browser.close(); await server.close();
