/* r424-F6 VISUAL LOOK — the transcript print preview, and its PDF
 * rendering under print emulation (the print stylesheet's own seat:
 * chrome gone, A4 hairlines, tabular grades). */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'STUDENT' });

test('print results look — preview + printed page', async ({ page }) => {
  await page.goto('/student/results');
  await page.waitForTimeout(1500);
  const printBtn = page.getByRole('button', { name: /طباعة/ }).first();
  await expect(printBtn).toBeVisible();
  await printBtn.click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/print-preview-1440.png` });
  /* Emulate print + capture the rendered PDF directly (the real
     chrome-free page a printer would receive). */
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/print-emulated-1440.png` });
  await page.pdf({
    path: `${SHOTS}/transcript-print.pdf`,
    format: 'A4',
    printBackground: true,
  }).catch(() => undefined);
  await page.emulateMedia({ media: null });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/print-preview-390.png` });
});
