import { chromium } from 'playwright';
import { installMockApi, seedSession, standardRoutes } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';
const b = await chromium.launch();
for (const width of [390, 1440]) for (const theme of ['light','dark']) {
  const ctx = await b.newContext({ viewport: { width, height: width<500?844:900 }, colorScheme: theme as any, extraHTTPHeaders: {'Accept-Language':'ar'} });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip','1'); } catch {} (window as any).__name = (f:any)=>f; });
  await seedSession(ctx, ROLE_USERS.TEACHER, { theme }); await installMockApi(ctx, { sessionUser: ROLE_USERS.TEACHER, routes: standardRoutes() });
  const p = await ctx.newPage(); await p.goto('http://localhost:4173/teacher/intelligence/offr_e2e_algorithms'); await p.waitForLoadState('networkidle').catch(()=>{}); await p.waitForTimeout(1500);
  await p.getByRole('tab', { name: 'إدارة المنهج' }).first().click({ timeout: 8000 }); await p.waitForTimeout(1200);
  const el = await p.$('.cur-structure, .cur-list');
  const root = await p.evaluateHandle(() => (document.querySelector('.cur-list') || document.querySelector('.cur-structure'))?.closest('section,div.card,div') as HTMLElement);
  const box = await p.evaluate(() => { const e = document.querySelector('.cur-structure'); return e ? e.parentElement!.parentElement!.className : 'none'; });
  console.log(width, 'structure parent', box, !!el);
  await p.evaluate(() => { const e = document.querySelector('.cur-lec-row'); e?.scrollIntoView({ block: 'start' }); });
  await p.waitForTimeout(600);
  await p.screenshot({ path: `/tmp/r387-panel-${width}-${theme}.png` });
  await p.locator('.cur-lec-select').first().click(); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelector('.cur-structure')?.scrollIntoView({ block: 'start' }); }); await p.waitForTimeout(500);
  await p.screenshot({ path: `/tmp/r387-panel-${width}-${theme}-struct.png` });
  await ctx.close();
}
await b.close();
