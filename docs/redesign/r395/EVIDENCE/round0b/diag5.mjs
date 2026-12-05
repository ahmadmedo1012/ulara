import { chromium } from '@playwright/test';
const mockMod = await import('/tmp/r395-reviews/fixtures-bundle.mjs');
const apiMod = await import('/tmp/r395-reviews/api-fixtures-bundle.mjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LONG = (n) => 'هذا نصٌّ عربيٌّ طويل جداً يُختبر به عرض التخطيط عند التمرير والالتفاف والاقتصاص '.repeat(Math.ceil(n / 60)).slice(0, n);
const withTranscript = { ...apiMod.LECTURE_DETAIL, transcriptUrl: '/api/v1/media/transcript.vtt' };
const vtt = (n) => {
  let s = 'WEBVTT\n\n';
  for (let i = 0; i < n; i++) {
    const st = i * 4, en = st + 3.5;
    const c = (x) => `00:${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}.000`;
    s += `${c(st)} --> ${c(en)}\nمقطع رقم ${i + 1}\n\n`;
  }
  return s;
};
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar' });
await mockMod.installMockApi(ctx, { sessionUser: apiMod.STUDENT_USER, selectedInstitution: true,
  overrides: [{ method: 'GET', path: '/lectures/:lectureId', json: { data: withTranscript } }] });
await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme: 'light' });
await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE-ERR', m.text().slice(0, 120)); });
page.on('response', (r) => { if (r.url().includes('transcript')) console.log('RES', r.status(), r.headers()['content-type'], r.url()); });
await page.route('**/transcript.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/vtt', body: vtt(200) }));
await page.goto('http://127.0.0.1:5311/student/lectures/lec_e2e_greedy', { waitUntil: 'domcontentloaded' });
await sleep(3500);
console.log('section:', await page.evaluate(() => !!document.querySelector('section[aria-label="النص المكتوب"]')));
console.log('cue buttons:', await page.evaluate(() => document.querySelectorAll('section[aria-label="النص المكتوب"] button').length));
await browser.close();
