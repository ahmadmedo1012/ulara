import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const BASE = 'http://127.0.0.1:5311';
const OUT = '/tmp/r395-reviews/round0b/student';
const mockMod = await import('/tmp/r395-reviews/fixtures-bundle.mjs');
const apiMod = await import('/tmp/r395-reviews/api-fixtures-bundle.mjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
const manifest = [];
for (const [vpName, vp] of [['desk', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: vp, locale: 'ar' });
    await mockMod.installMockApi(ctx, { sessionUser: apiMod.STUDENT_USER, selectedInstitution: true });
    await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
    const page = await ctx.newPage();
    await page.goto(BASE + '/student/lectures/' + apiMod.LECTURE_ID, { waitUntil: 'networkidle', timeout: 30000 });
    await sleep(3000); // settle ≥2.6s
    const f1 = `${OUT}/${vpName}-${theme}-lecture-player.png`;
    await page.screenshot({ path: f1 });
    // scrolled-to-bottom companion
    await page.evaluate(() => { const sc = document.querySelector('.content') || document.scrollingElement; sc.scrollTop = sc.scrollHeight; });
    await sleep(900);
    const f2 = `${OUT}/${vpName}-${theme}-lecture-player-bottom.png`;
    await page.screenshot({ path: f2 });
    writeFileSync(f1 + '.txt', await page.evaluate(() => document.body.innerText));
    manifest.push({ vp: vpName, theme, files: [f1, f2] });
    console.log('OK', vpName, theme);
    await ctx.close();
  }
}
writeFileSync('/tmp/r395-reviews/round0b/manifest-player-fix.json', JSON.stringify(manifest, null, 2));
await browser.close();
