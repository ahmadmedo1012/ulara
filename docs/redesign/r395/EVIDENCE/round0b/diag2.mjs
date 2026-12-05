import { chromium } from '@playwright/test';
const mockMod = await import('/tmp/r395-reviews/fixtures-bundle.mjs');
const apiMod = await import('/tmp/r395-reviews/api-fixtures-bundle.mjs');
const browser = await chromium.launch();
const ctx = await browser.newContext();
const withTranscript = { ...apiMod.LECTURE_DETAIL, transcriptUrl: '/api/v1/media/transcript.vtt' };
await mockMod.installMockApi(ctx, { sessionUser: apiMod.STUDENT_USER, selectedInstitution: true,
  overrides: [{ method: 'GET', path: '/lectures/:lectureId', json: { data: withTranscript } }] });
const page = await ctx.newPage();
const resp = await page.request.get('http://127.0.0.1:5311/api/v1/lectures/lec_e2e_greedy');
console.log('status', resp.status(), 'body[:200]:', (await resp.text()).slice(0, 200));
await browser.close();
