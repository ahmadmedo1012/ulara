import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await pg.goto('http://localhost:4173/', { waitUntil: 'load' });
// wait for the preloader to clear and band content to be present
await pg.waitForTimeout(3500);
await pg.evaluate(() => { const p = document.querySelector('#progress'); if (p) p.scrollIntoView({block:'center'}); });
await pg.waitForTimeout(1200);
await pg.screenshot({ path: '/tmp/r389-vp2-band04.png' });
console.log('scrollY', await pg.evaluate(() => window.scrollY), 'preloader?', await pg.evaluate(() => !!document.querySelector('.w369-preloader, [class*=preloader], [class*=loader]')));
await b.close();
