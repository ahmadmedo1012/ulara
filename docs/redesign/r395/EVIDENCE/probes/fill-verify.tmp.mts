import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', colorScheme: 'light' });
const { installMockApi, seedSession } = await import('/home/rh2011/wt/r395-A/frontend/tests/e2e/fixtures/mock-transport.ts');
const { ROLE_USERS } = await import('/home/rh2011/wt/r395-A/frontend/tests/e2e/fixtures/api-fixtures.ts');
await installMockApi(ctx, { sessionUser: ROLE_USERS.STUDENT, selectedInstitution: false });
await seedSession(ctx, ROLE_USERS.STUDENT, { theme: 'light', selectedInstitution: false });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:5312/student/profile', { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1500);
const r = await page.evaluate(`(function(){
  var meter = document.querySelector('.r305p-hero-meter');
  var rail = meter && meter.querySelector('.progress');
  var fill = meter && meter.querySelector('.progress-fill');
  var readout = meter && meter.querySelector('.r305p-hero-meter-value');
  if (!rail || !fill) return { error: 'missing nodes' };
  return {
    railWidth: rail.getBoundingClientRect().width,
    fillWidth: fill.getBoundingClientRect().width,
    fillStyleWidth: fill.style.width,
    ratio: (fill.getBoundingClientRect().width / rail.getBoundingClientRect().width),
    readout: readout ? readout.textContent : null,
  };
})()`);
console.log(JSON.stringify(r, null, 1));
await browser.close();
