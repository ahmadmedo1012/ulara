import { chromium } from '@playwright/test';
const BASE = 'http://127.0.0.1:5311';
const OUT = '/tmp/r395-reviews/round0b/break';
const mockMod = await import('/tmp/r395-reviews/fixtures-bundle.mjs');
const apiMod = await import('/tmp/r395-reviews/api-fixtures-bundle.mjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LONG = (n) => 'هذا نصٌّ عربيٌّ طويل جداً يُختبر به عرض التخطيط عند التمرير والالتفاف والاقتصاص '.repeat(Math.ceil(n / 60)).slice(0, n);
const withTranscript = { ...apiMod.LECTURE_DETAIL, transcriptUrl: '/api/v1/media/transcript.vtt' };
const vtt = (n, textLen) => {
  let s = 'WEBVTT\n\n';
  for (let i = 0; i < n; i++) {
    const st = i * 4, en = st + 3.5;
    const c = (x) => `00:${String(Math.floor(x / 60)).padStart(2, '0')}:${String(Math.floor(x % 60)).padStart(2, '0')}.000`;
    s += `${c(st)} --> ${c(en)}\n${textLen ? LONG(textLen) : `مقطع التسمية رقم ${i + 1}`}\n\n`;
  }
  return s;
};
const override = (method, path, json, status) => ({ method, path, json: { data: json }, status });
const browser = await chromium.launch();
const PLAYER = `/student/lectures/${apiMod.LECTURE_ID}`;

async function boot(vttBody, hard404 = false) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar' });
  await mockMod.installMockApi(ctx, { sessionUser: apiMod.STUDENT_USER, selectedInstitution: true, overrides: [override('GET', '/lectures/:lectureId', withTranscript)] });
  await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme: 'light' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
  const page = await ctx.newPage();
  await page.route('**/transcript.vtt', (r) => hard404 ? r.fulfill({ status: 404, body: 'nope' }) : r.fulfill({ status: 200, contentType: 'text/vtt', body: vttBody }));
  await page.goto(BASE + PLAYER, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(3000);
  // scroll the transcript section into view (aria-label «النص المكتوب»)
  await page.locator('section[aria-label="النص المكتوب"]').scrollIntoViewIfNeeded().catch(() => {});
  await sleep(1200);
  return { ctx, page };
}
for (const [name, body, hard404] of [['transcript-200rows', vtt(200, 0), false], ['transcript-longcue', vtt(8, 300), false], ['transcript-0rows', 'WEBVTT\n\n', false], ['transcript-404', '', true]]) {
  const { ctx, page } = await boot(body, hard404);
  await page.screenshot({ path: `${OUT}/brk-${name}.png` });
  const stats = await page.evaluate(() => {
    const sec = document.querySelector('section[aria-label="النص المكتوب"]');
    if (!sec) return 'no-section';
    const btns = sec.querySelectorAll('button').length;
    const search = sec.querySelector('input');
    return { cueButtons: btns, hasSearch: !!search, height: sec.getBoundingClientRect().height };
  });
  console.log('SHOT', name, JSON.stringify(stats));
  await ctx.close();
}
// phone variant of the 200-row one
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar' });
  await mockMod.installMockApi(ctx, { sessionUser: apiMod.STUDENT_USER, selectedInstitution: true, overrides: [override('GET', '/lectures/:lectureId', withTranscript)] });
  await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme: 'light' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
  const page = await ctx.newPage();
  await page.route('**/transcript.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/vtt', body: vtt(200, 0) }));
  await page.goto(BASE + PLAYER, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(3000);
  await page.locator('section[aria-label="النص المكتوب"]').scrollIntoViewIfNeeded().catch(() => {});
  await sleep(1000);
  await page.screenshot({ path: `${OUT}/brk-transcript-200rows-phone.png` });
  console.log('SHOT transcript-200rows-phone');
  await ctx.close();
}
await browser.close();
