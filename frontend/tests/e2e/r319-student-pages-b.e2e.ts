/**
 * r319-student-pages-b.e2e.ts — C3-S2: the student PERSONAL pages join
 * the sheet system (§B2 grammar sweep, the pages-B half of Cycle 3).
 *
 * The pages-A spec (r319-student-pages-a) pinned the academic family;
 * this one pins the personal half from the USER'S side of the glass —
 * STUDENT role, chromium, light theme, hermetic mock transport + frozen
 * clock (FIXED_NOW 2026-03-15T10:00Z — a SUNDAY, so the schedule's
 * week rotation anchors on today and the WeekStrip inks cell 0):
 *
 *  1. SECTION BARS — every visited route opens its regions with the
 *     mono-indexed title bar (`[01] …`), the gutter index mono/LTR/
 *     aria-hidden, ≥2 bars per route except /student/messages (the
 *     inbox is ONE log section — its [01] is pinned, honestly, with
 *     nothing fabricated beside it).
 *  2. INDICATORS — the §B2 instruments render where the data exists:
 *     the WeekStrip (schedule: today inked, dates 15–21), BarCount
 *     mono metas, the TODAY/UNREAD/LINKED mono chips, the hatched
 *     EmptyCell (profile links tab's UNLINKED rows ride chips — the
 *     empty cell itself is pinned on the AI sidebar corpus).
 *  3. NO ROUNDED CHROME — the card/chip class sample on each route
 *     computes borderRadius 0px (the R313 collapsed ladder).
 *  4. The retired ambient page code stays absent from the rendered page.
 *
 * Routes: /student/profile · /student/messages (stateful /messages
 * envelope with unread meta — the standard table carries no messages)
 * · /student/ai (stateful /me/gaps + /ai/conversations — the standard
 * table carries neither) · /student/schedule (the standard enrollments'
 * two schedule slots: Sunday + Tuesday).
 */
import { expectSheetSections } from './fixtures/sheet-sections';
import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulJson } from './fixtures/mock-transport';
import { R369_RADII } from './fixtures/r369-radii';

test.use({ e2eRole: 'STUDENT' });

/* Shared reader — the §B2 bar's own contract (mono index, LTR,
 * decorative) + the ambient sheet-code line. */
async function readBars(page: import('@playwright/test').Page) {
  return page.locator('.r319s-bar').evaluateAll((els) =>
    els.map((el) => ({
      title: el.querySelector('.r319s-bar-title')?.textContent ?? '',
      index: (el.querySelector('.r319s-bar-index')?.textContent ?? '').trim(),
      indexDir: el.querySelector('.r319s-bar-index')?.getAttribute('dir'),
      indexHidden: el.querySelector('.r319s-bar-index')?.getAttribute('aria-hidden'),
      indexMono: el.querySelector('.r319s-bar-index')
        ? getComputedStyle(el.querySelector('.r319s-bar-index')!).fontFamily
        : '',
      hasRule: el.querySelector('.r319s-bar-rule') !== null,
    })),
  );
}

async function expectSheetContract(page: import('@playwright/test').Page) {
  /* r324 X10 re-pin: the ambient sheet code is RETIRED from the DOM
   * (the innerText jargon sweep) — the e2e belt pins the retirement
   * on the REAL rendered page, structure-agnostically (some routes
   * here carry no h1.pf-page-title): the corner-code line must be
   * gone AND its text must never leak into the page's innerText. */
  const code = page.locator('.page-sheet-code');
  await expect(code).toHaveCount(0);
  const pageText = await page.evaluate(() => document.body?.innerText ?? '');
  expect(pageText).not.toContain('SHEET S-01');
}

test.describe('student pages B — §B2 sheet grammar (chromium · light)', () => {
  test.use({ themeSeed: 'light' });

  test('/student/profile — sheet sections (r405: the numbered indexes retired), غير مرتبط chips, scale-radius cards', async ({ page }) => {
    await page.goto('/student/profile');
    await expect(page.locator('h1.pf-page-title')).toBeVisible({ timeout: 20000 });
    /* The default academic tab shows its bar; the account-level password
     * block below the tabs closes the sheet with the second bar. r405 —
     * the numbered [nn] indexes retired (the tabs own the facet order);
     * the heads carry the titles alone. */
    const profileHeads = page.locator('section.sg-section > header.sg-head');
    await expect(profileHeads.locator('h2.sg-title'))
      .toHaveText(['المعلومات الأكاديمية', 'تغيير كلمة المرور']);
    await expect(profileHeads.locator('.sg-index[aria-hidden="true"]')).toHaveCount(0);
    await expect(profileHeads.first()).toHaveCSS('border-bottom-style', 'none');

    /* The links tab — the §B2 indicator contract: the three unlinked
     * accounts ride the mono chip register + the bar's linked/total
     * mono ratio meta (0/3 — real localStorage data, nothing linked). */
    await page.getByRole('tab', { name: 'الحسابات البحثية' }).click();
    await expect(page.getByRole('heading', { name: 'الحسابات الأكاديمية' })).toBeVisible();
    const chips = page.locator('.r319s-chip', { hasText: 'غير مرتبط' });
    await expect(chips).toHaveCount(3);
    expect(await chips.first().getAttribute('dir')).toBeNull();
    const linksBar = page.locator('.sg-head', { hasText: 'الحسابات الأكاديمية' });
    await expect(linksBar.locator('.sg-aside bdi[dir=ltr]')).toHaveText('0/3');

    // The account card (the card class sample) computes radius 0.
    const card = page.locator('section.sg-section').filter({ has: linksBar });
    await expect(card).toBeVisible();
    expect(R369_RADII).toContain(await card.evaluate((el) => getComputedStyle(el).borderRadius));

    await expectSheetContract(page);
  });

  test('/student/messages — سجلّ الرسائل bar, mono total + UNREAD chips', async ({ page }) => {
    /* The standard table carries no messages — the inbox's real wire
     * shape (paginated envelope, meta SIBLING of data, unread count)
     * rides the stateful transport. One unread incoming row (from the
     * teacher, to the student) + one sent row. */
    const ME = 'usr_e2e_student';
    await installStatefulApi(page, [
      {
        method: 'GET',
        pattern: '**/api/v1/messages**',
        fulfill: async ({ route }) => {
          await statefulJson(route, 200, {
            data: [
              {
                id: 'msg_e2e_1',
                body: 'تذكير: تسليم الواجب الثالث غداً.',
                createdAt: '2026-03-15T08:30:00.000Z',
                readAt: null,
                fromUser: { id: 'usr_e2e_teacher', firstName: 'ليلى', lastName: 'الفيتوري', avatarColor: null },
                toUser: { id: ME, firstName: 'أحمد', lastName: 'الزاوي', avatarColor: null },
              },
              {
                id: 'msg_e2e_2',
                body: 'شكراً على التوضيح.',
                createdAt: '2026-03-14T14:00:00.000Z',
                readAt: '2026-03-14T15:00:00.000Z',
                fromUser: { id: ME, firstName: 'أحمد', lastName: 'الزاوي', avatarColor: null },
                toUser: { id: 'usr_e2e_teacher', firstName: 'ليلى', lastName: 'الفيتوري', avatarColor: null },
              },
            ],
            meta: { page: 1, limit: 30, total: 2, totalPages: 1, unread: 1 },
          });
        },
      },
    ]);

    await page.goto('/student/messages');
    await expect(page.locator('h1')).toBeVisible({ timeout: 20000 });
    /* The inbox is ONE log section — its single bar (honest: nothing is
     * fabricated beside the log). */
    await expect(page.locator('.r319s-bar')).toHaveCount(1, { timeout: 15000 });

    const bars = await readBars(page);
    expect(bars[0]!.title).toBe('سجلّ الرسائل');
    /* r351 A2 (Q2): the gutter numeral is retired — the bar's title and
     * its mono meta carry the section alone. */
    expect(bars[0]!.index).toBe('');

    /* The bar's mono meta — r405: the padded `02` register retired for
     * the academic voice; the honest total reads as countAr («رسالتان»,
     * visible and accessible in one text) + the UNREAD 1 summary chip
     * (the same register the rows ride). */
    const meta = page.locator('.r319s-bar-meta');
    await expect(meta.locator('.r319s-count')).toHaveText('رسالتان');
    await expect(meta.locator('.r319s-chip')).toHaveText('غير مقروءة 1');

    /* The unread incoming row carries its §B2 mono chip; the sent row
     * never does. */
    const rowChips = page.locator('.list-row .r319s-chip');
    await expect(rowChips).toHaveCount(1);
    await expect(rowChips).toHaveText('غير مقروءة');

    // The mono chip (the class sample) computes radius 0.
    expect(R369_RADII).toContain(await rowChips.first().evaluate((el) => getComputedStyle(el).borderRadius));

    await expectSheetContract(page);
  });

  /* r351 AI-3 (A3's smallest-hunk update — the page's design changed,
   * this pin follows it): the numbered §B2 bars retired from /student/ai
   * (the calm chat surface — one quiet labels row instead of a numbered
   * report). The gaps strip, the cards' square-radius contract, and the
   * sheet contract all stay pinned. */
  test('/student/ai — فجواتك + محادثاتك + أسئلة مقترحة (r351: quiet labels, no numerals)', async ({ page }) => {
    await installStatefulApi(page, [
      {
        method: 'GET',
        pattern: '**/api/v1/me/gaps',
        fulfill: async ({ route }) => {
          await statefulJson(route, 200, {
            data: [
              {
                conceptId: 'cpt_e2e_dp',
                conceptName: 'البرمجة الديناميكية',
                courseId: 'crs_e2e_algorithms',
                courseName: 'مقدمة في الخوارزميات',
                courseColor: '#7c3aed',
                level: 0.2,
                recommendedLectureId: 'lec_e2e_greedy',
                recommendedLectureTitle: 'الخوارزميات الجشعة',
              },
              {
                conceptId: 'cpt_e2e_greedy',
                conceptName: 'الخوارزميات الجشعة',
                courseId: 'crs_e2e_algorithms',
                courseName: 'مقدمة في الخوارزميات',
                courseColor: '#7c3aed',
                level: 0.5,
                recommendedLectureId: 'lec_e2e_greedy',
                recommendedLectureTitle: 'الخوارزميات الجشعة',
              },
            ],
          });
        },
      },
      {
        method: 'GET',
        pattern: '**/api/v1/ai/conversations',
        fulfill: async ({ route }) => {
          await statefulJson(route, 200, {
            data: [
              { id: 'conv_e2e_1', title: 'تحليل التعقيد', createdAt: '2026-03-14T09:00:00.000Z' },
              { id: 'conv_e2e_2', title: 'مراجعة الجشع', createdAt: '2026-03-13T18:00:00.000Z' },
            ],
          });
        },
      },
    ]);

    await page.goto('/student/ai');
    await expect(page.locator('h1.pf-page-title')).toBeVisible({ timeout: 20000 });
    /* The numbered bars are GONE (the r351 calm redesign) — the quiet
     * labels own the sections instead. */
    await expect(page.locator('.r319s-bar')).toHaveCount(0, { timeout: 15000 });
    const labels = page.locator('.ai-side-label, .ai-gaps-head .ai-side-label');
    /* r405 W6 — the landing opens greeting-only, so the canvas carries
     * the welcome deck and the sidebar's «أسئلة مقترحة» card rests (one
     * seat per state — the same starters may not own two seats). The
     * quiet-label contract itself is unchanged. */
    await expect(labels).toHaveCount(2, { timeout: 15000 });
    expect(await labels.allTextContents()).toEqual(['فجواتك', 'محادثاتك']);
    await expect(page.locator('.r405-ai-welcome-card')).toHaveCount(3, { timeout: 15000 });
    /* The gaps strip still renders its measured cards (top-3). */
    await expect(page.locator('.ai-gap-card')).toHaveCount(2, { timeout: 15000 });

    // The gap card (the card class sample) computes radius 0.
    const gapCard = page.locator('.ai-gap-card').first();
    expect(R369_RADII).toContain(await gapCard.evaluate((el) => getComputedStyle(el).borderRadius));

    await expectSheetContract(page);
  });

  test('/student/schedule — WeekStrip + الأحد (TODAY) + الثلاثاء day bars', async ({ page }) => {
    await page.goto('/student/schedule');
    await expect(page.locator('h1.pf-page-title')).toBeVisible({ timeout: 20000 });

    /* The §B2 week strip — the page's genuine today context: 7 cells,
     * today (FIXED_NOW 2026-03-15, a Sunday) inked with its mono date. */
    const strip = page.locator('.r319s-weekstrip');
    await expect(strip).toBeVisible({ timeout: 15000 });
    await expect(strip.locator('.r319s-weekcell')).toHaveCount(7);
    const todayCell = strip.locator('.r319s-weekcell--today');
    await expect(todayCell).toHaveCount(1);
    await expect(todayCell).toHaveAttribute('aria-current', 'date');
    await expect(todayCell.locator('.r319s-weekcell-date')).toHaveText('15');

    /* The standard enrollments' two slots (Sunday 09:00 + Tuesday
     * 11:00) — today-first rotation: الأحد (TODAY chip, 01 slot) then
     * الثلاثاء (01 slot). */
    const heads = await expectSheetSections(page, [['00', 'الأحد'], ['02', 'الثلاثاء']]);
    /* r405: the day counts speak in the academic voice — the padded `01`
     * register retired for countAr («حصة واحدة»), visible and
     * accessible in one text. */
    const counts = await heads.locator('.r319s-count').allTextContents();
    expect(counts).toEqual(['حصة واحدة', 'حصة واحدة']);

    // Today's marker — the §B2 mono chip register.
    await expect(page.locator('.r319s-chip', { hasText: 'اليوم' })).toHaveCount(1);

    // The day's RowList (the card class sample) computes radius 0.
    const rowlist = page.locator('.pf-rowlist').first();
    await expect(rowlist).toBeVisible();
    expect(R369_RADII).toContain(await rowlist.evaluate((el) => getComputedStyle(el).borderRadius));

    await expectSheetContract(page);
  });
});
