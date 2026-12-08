import { chromium } from '@playwright/test';
import { tsImport } from 'tsx/esm/api';
const ROOT = '/home/z/my-project/ulara';
const mod = await tsImport(new URL(`file://${ROOT}/frontend/tests/e2e/fixtures/mock-transport.ts`).href, import.meta.url);
const { installMockApi, seedSession } = mod;
const STUDENT_USER = { id: 'usr_e2e_student', email: 'student@zu.edu.ly', firstName: 'أحمد', lastName: 'المبروك', role: 'STUDENT', avatarColor: '#2563eb', avatarInitials: 'أم', scopeFacultyId: null };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', timezoneId: 'UTC' });
await ctx.addInitScript(() => { sessionStorage.setItem('ulara-intro-skip', '1'); });
await seedSession(ctx, STUDENT_USER, { theme: 'dark' });
await installMockApi(ctx, { sessionUser: STUDENT_USER });
const page = await ctx.newPage();
page.on('console', m => console.log('BROWSER:', m.text()));
await page.goto('http://localhost:3000/student/dashboard', { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
const probe = await page.evaluate(() => {
  const pick = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { sel, bg: cs.backgroundColor, varBg: cs.getPropertyValue('--bg'), varPaper: cs.getPropertyValue('--w-paper') };
  };
  const sg = document.querySelector('.sheet-grain');
  if (sg) {
    const c = getComputedStyle(sg);
    console.log('FILM:', JSON.stringify({ bg: c.backgroundColor, opacity: c.opacity, varBg: c.getPropertyValue('--bg'), peach: c.getPropertyValue('--c-peach-ink'), lav: c.getPropertyValue('--c-lavender-ink'), bgImageLen: c.backgroundImage.length }));
  }
  const pts = [[700,80],[500,90],[900,120]];
  const els = pts.map(p => {
    const el = document.elementFromPoint(p[0], p[1]);
    if (!el) return p + ': none';
    const cs = getComputedStyle(el);
    let out = `${p}: <${el.tagName.toLowerCase()} class="${(el.className||'').toString().slice(0,50)}">`;
    // walk up the tree looking for the first ancestor with a painted background or image
    let node = el;
    for (let i = 0; i < 12 && node; i++) {
      const c2 = getComputedStyle(node);
      if (c2.backgroundColor !== 'rgba(0, 0, 0, 0)' || c2.backgroundImage !== 'none') {
        out += ` | PAINTER <${node.tagName.toLowerCase()} class="${(node.className||'').toString().slice(0,40)}"> bg=${c2.backgroundColor} img=${c2.backgroundImage.slice(0,140)}`;
        break;
      }
      node = node.parentElement;
    }
    return out;
  });
  console.log('POINTS:', JSON.stringify(els, null, 1));
  const htmlEl = document.documentElement;
  const bodyEl = document.body;
  const hcs = getComputedStyle(htmlEl); const bcs = getComputedStyle(bodyEl);
  return [
    { sel: 'html', bg: hcs.backgroundColor, varBg: hcs.getPropertyValue('--bg') },
    { sel: 'body', bg: bcs.backgroundColor, varBg: bcs.getPropertyValue('--bg'), wPaper: bcs.getPropertyValue('--w-paper') },
    pick('.has-shell'), pick('.content'),
  ];
});
console.log(JSON.stringify(probe, null, 1));
await browser.close();
