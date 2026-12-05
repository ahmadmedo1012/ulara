import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', colorScheme: 'light' });
const { installMockApi, seedSession } = await import('/home/rh2011/wt/r395-A/frontend/tests/e2e/fixtures/mock-transport.ts');
const { ROLE_USERS } = await import('/home/rh2011/wt/r395-A/frontend/tests/e2e/fixtures/api-fixtures.ts');
await installMockApi(ctx, { sessionUser: ROLE_USERS.STUDENT, selectedInstitution: false });
await seedSession(ctx, ROLE_USERS.STUDENT, { theme: 'light', selectedInstitution: false });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:5312/student/gamification', { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1500);
const out = await page.evaluate(`(function(){
  function info(sel) {
    var el = document.querySelector(sel);
    if (!el) return null;
    var cs = getComputedStyle(el);
    return { sel, color: cs.color, bg: cs.backgroundColor,
      textFaint: cs.getPropertyValue('--text-faint').trim(),
      textMuted: cs.getPropertyValue('--text-muted').trim(),
      textSecondary: cs.getPropertyValue('--text-secondary').trim(),
      goldInk: cs.getPropertyValue('--gold-ink').trim(),
      fontSize: cs.fontSize, fontWeight: cs.fontWeight };
  }
  return [
    info('.sg-desc'),
    info('.g369-progress-tier'),
    info('.g369-level[data-earned="false"] .g369-level-idx') || info('.g369-level-idx'),
    info('.r319s-mono.r319s-count'),
    { rootTextFaint: getComputedStyle(document.documentElement).getPropertyValue('--text-faint').trim(),
      rootGoldInk: getComputedStyle(document.documentElement).getPropertyValue('--gold-ink').trim(),
      rootTextMuted: getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim() },
  ];
})()`);
console.log(JSON.stringify(out, null, 1));
await browser.close();
