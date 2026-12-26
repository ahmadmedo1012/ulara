# Builds a temporary instrumented copy of the tour spec. The original stays untouched.
import pathlib, shutil
e2e = pathlib.Path('frontend/tests/e2e')
src = (e2e / 'onboarding-first-entry.e2e.ts').read_text()
old = """  await page.reload();
  await expect(page.getByRole('heading', { name: 'لوحة التحكم', exact: true })).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  const replay"""
new = """  await recordReload(page, async () => {
    await page.reload();
    await expect(page.getByRole('heading', { name: 'لوحة التحكم', exact: true })).toBeVisible();
  });
  await expect(dialog(page)).toHaveCount(0);
  const replay"""
assert src.count(old) == 1
out = "import { recordReload } from './zz-timeline-helper';\n" + src.replace(old, new)
(e2e / 'zz-tour-timeline.e2e.ts').write_text(out)
shutil.copy('diag/timeline-helper.ts.tmpl', e2e / 'zz-timeline-helper.ts')
