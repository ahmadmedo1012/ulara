/* retry: checkpoint modal scenarios with video metadata wait */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = 'http://127.0.0.1:5311';
const OUT = '/tmp/r395-reviews/round0b/break';
mkdirSync(OUT, { recursive: true });
const mockMod = await import('/tmp/r395-reviews/fixtures-bundle.mjs');
const apiMod = await import('/tmp/r395-reviews/api-fixtures-bundle.mjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LONG = (n) => 'هذا نصٌّ عربيٌّ طويل جداً يُختبر به عرض التخطيط عند التمرير والالتفاف والاقتصاص '.repeat(Math.ceil(n / 60)).slice(0, n);

const longLecture = {
  ...apiMod.LECTURE_DETAIL,
  title: LONG(120),
  description: LONG(200),
  chapters: [
    { id: 'chp_x1', title: LONG(90), startSec: 0, endSec: 240, ordinal: 1, conceptId: null, concept: null },
    { id: 'chp_x2', title: 'فصل عادي', startSec: 240, endSec: 720, ordinal: 2, conceptId: null, concept: null },
  ],
  checkpoints: [{
    id: 'ckp_x1', triggerSec: 0,
    question: LONG(180),
    options: [LONG(140), LONG(60), 'خيار قصير', 'خيار آخر'],
    conceptId: null, answers: [],
  }],
};
const withTranscript = { ...longLecture, transcriptUrl: '/api/v1/media/transcript.vtt' };
const vtt8 = (() => {
  let s = 'WEBVTT\n\n';
  for (let i = 0; i < 8; i++) {
    const st = i * 4, en = st + 3.5;
    const c = (x) => `00:${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}.000`;
    s += `${c(st)} --> ${c(en)}\nمقطع التسمية رقم ${i + 1}\n\n`;
  }
  return s;
})();
const override = (method, path, json, status) => ({ method, path, json: { data: json }, status });
const PLAYER = `/student/lectures/${apiMod.LECTURE_ID}`;

const browser = await chromium.launch();

async function boot(overrides) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar' });
  await mockMod.installMockApi(ctx, { sessionUser: apiMod.STUDENT_USER, selectedInstitution: true, overrides });
  await ctx.route('**/media/transcript.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/vtt', body: vtt8 }));
  await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme: 'light' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
  const page = await ctx.newPage();
  await page.goto(BASE + PLAYER, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(2500);
  // wait until the video element has metadata, then seek past the trigger
  const seeked = await page.evaluate(async () => {
    const v = document.querySelector('video');
    if (!v) return 'no-video';
    for (let i = 0; i < 40 && v.readyState < 1; i++) await new Promise((r) => setTimeout(r, 100));
    if (v.readyState < 1) return 'no-metadata';
    v.pause();
    v.currentTime = 305;
    await new Promise((r) => setTimeout(r, 300));
    return `currentTime=${v.currentTime} readyState=${v.readyState}`;
  });
  console.log('seek:', seeked);
  // native timeupdates now fire on seek; give React a beat
  await sleep(1500);
  return { ctx, page };
}

// A) long strings in the modal
{
  const { ctx, page } = await boot([override('GET', '/lectures/:lectureId', withTranscript)]);
  const dlg = await page.evaluate(() => {
    const q = document.querySelector('[role="dialog"], dialog, .modal, [class*="checkpoint"]');
    return q ? q.className.toString().slice(0, 80) : 'none';
  });
  console.log('dialog probe:', dlg);
  await page.screenshot({ path: `${OUT}/brk-checkpoint-long.png`, fullPage: false });
  console.log('SHOT brk-checkpoint-long');
  // answer it: click the first option button inside the dialog
  const clicked = await page.evaluate(() => {
    const scope = document.querySelector('[role="dialog"], dialog, [class*="checkpoint"], [class*="modal"]');
    if (!scope) return 'no-scope';
    const btns = [...scope.querySelectorAll('button')].filter((b) => b.textContent.trim().length > 0);
    if (!btns.length) return 'no-buttons:' + scope.querySelectorAll('button').length;
    btns[0].click();
    return 'clicked:' + btns[0].textContent.trim().slice(0, 40);
  });
  console.log('answer:', clicked);
  await sleep(1500);
  await page.screenshot({ path: `${OUT}/brk-checkpoint-answered.png`, fullPage: false });
  console.log('SHOT brk-checkpoint-answered');
  await ctx.close();
}

// B) answer API fails → retry/error state
{
  const { ctx, page } = await boot([
    override('GET', '/lectures/:lectureId', withTranscript),
    { method: 'POST', path: '/lectures/:lectureId/checkpoints/:checkpointId/answer', json: { error: { code: 'NETWORK', message: 'فشل الاتصال' } }, status: 500 },
  ]);
  const clicked = await page.evaluate(() => {
    const scope = document.querySelector('[role="dialog"], dialog, [class*="checkpoint"], [class*="modal"]');
    if (!scope) return 'no-scope';
    const btns = [...scope.querySelectorAll('button')].filter((b) => b.textContent.trim().length > 0);
    if (!btns.length) return 'no-buttons';
    btns[0].click();
    return 'clicked-first:' + btns[0].textContent.trim().slice(0, 30);
  });
  console.log('answer-fail click:', clicked);
  await sleep(1800);
  await page.screenshot({ path: `${OUT}/brk-checkpoint-api-fail.png`, fullPage: false });
  console.log('SHOT brk-checkpoint-api-fail');
  writeFileSync(`${OUT}/brk-checkpoint-api-fail.png.txt`, await page.evaluate(() => document.body.innerText));
  await ctx.close();
}

await browser.close();
console.log('DONE retry');
