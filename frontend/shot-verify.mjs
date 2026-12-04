import { chromium } from 'playwright';
const b = await chromium.launch();
async function cap(url, w, path, waitSel) {
  const pg = await b.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
  await pg.goto(url, { waitUntil: 'load' });
  await pg.waitForTimeout(3800);
  if (waitSel) { const el = await pg.$(waitSel); if (el) await el.scrollIntoViewIfNeeded().catch(()=>{}); await pg.waitForTimeout(600); }
  await pg.screenshot({ path, fullPage: false });
  await pg.close();
  console.log('captured', path);
}
await cap('http://localhost:4173/', 1440, '/tmp/v-hero.png');
await cap('http://localhost:4173/login', 1440, '/tmp/v-auth.png');
await cap('http://localhost:4173/', 390, '/tmp/v-hero-m.png');
await b.close();
