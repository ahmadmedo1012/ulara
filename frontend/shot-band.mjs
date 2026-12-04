import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await pg.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
const el = await pg.$('#progress');
if (el) { await el.scrollIntoViewIfNeeded(); await pg.waitForTimeout(600); await el.screenshot({ path: '/tmp/r389-band04.png' }); console.log('captured band04'); }
else console.log('NO #progress');
await b.close();
