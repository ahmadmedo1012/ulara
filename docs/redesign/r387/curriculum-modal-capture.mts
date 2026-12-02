import { chromium } from 'playwright';
import { installMockApi, seedSession, standardRoutes } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';
const b = await chromium.launch();
for (const width of [390, 1440]) for (const theme of ['light','dark']) {
  const ctx = await b.newContext({ viewport: { width, height: width<500?844:900 }, colorScheme: theme as any, extraHTTPHeaders: {'Accept-Language':'ar'} });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip','1'); } catch {} (window as any).__name = (f:any)=>f; });
  await seedSession(ctx, ROLE_USERS.TEACHER, { theme }); await installMockApi(ctx, { sessionUser: ROLE_USERS.TEACHER, routes: standardRoutes() });
  const p = await ctx.newPage(); await p.goto('http://localhost:4173/teacher/intelligence/offr_e2e_algorithms'); await p.waitForLoadState('networkidle').catch(()=>{}); await p.waitForTimeout(1500);
  await p.getByRole('tab', { name: 'إدارة المنهج' }).first().click({ timeout: 8000 }).catch((e)=>console.log('tab fail', String(e).slice(0,80)));
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `/tmp/r387-modal-${width}-${theme}-0panel.png` });
  await p.getByText('محاضرة جديدة').first().click({ timeout: 8000 }).catch((e)=>console.log('btn fail', String(e).slice(0,80)));
  await p.waitForTimeout(900);
  const dlg = await p.$('[role=dialog]');
  console.log(width, theme, 'dialog', !!dlg);
  await p.screenshot({ path: `/tmp/r387-modal-${width}-${theme}-1modal.png` });
  await ctx.close();
}
await b.close();
