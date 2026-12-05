import { chromium } from '@playwright/test';
const mockMod = await import('/tmp/r395-reviews/fixtures-bundle.mjs');
const apiMod = await import('/tmp/r395-reviews/api-fixtures-bundle.mjs');
const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: 'ar' });
const withTranscript = { ...apiMod.LECTURE_DETAIL, transcriptUrl: '/api/v1/media/transcript.vtt' };
await mockMod.installMockApi(ctx, { sessionUser: apiMod.STUDENT_USER, selectedInstitution: true,
  overrides: [{ method: 'GET', path: '/lectures/:lectureId', json: { data: withTranscript } }] });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:5311/student/courses', { waitUntil: 'domcontentloaded' });
const j = await page.evaluate(async () => {
  const r = await fetch('/api/v1/lectures/lec_e2e_greedy');
  const t = await r.text();
  try { const jj = JSON.parse(t); return { status: r.status, transcriptUrl: jj.data?.transcriptUrl }; }
  catch { return { status: r.status, head: t.slice(0, 120) }; }
});
console.log(JSON.stringify(j));
// also fetch the vtt
const v = await page.evaluate(async () => {
  const r = await fetch('/api/v1/media/transcript.vtt');
  return { status: r.status, head: (await r.text()).slice(0, 80), type: r.headers.get('content-type') };
});
console.log(JSON.stringify(v));
await browser.close();
