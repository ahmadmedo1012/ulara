import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await pg.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
const el = await pg.$('#progress');
if (el) { await el.scrollIntoViewIfNeeded(); await pg.waitForTimeout(700); await pg.screenshot({ path: '/tmp/r389-vp-band04.png' }); console.log('vp captured'); }
else console.log('NO #progress');
await b.close();
