/**
 * r305-shell-the reference.e2e.ts — قبول قشرة «المِنْجَر» (R305-A4) في المتصفح الحيّ.
 *
 * المراجعة التكاملية المستقلّة: مصفوفة (دور × عرض × سمة) على النقل
 * الوهمي (بلا خلفية ولا قاعدة بيانات)، وتُثبّت:
 *
 *  1. لا فيض أفقي على مستوى المستند (documentElement.scrollWidth ≤
 *     innerWidth) — سُلَّم التمرير المتعمَّد ≤640 داخل .table-wrap
 *     وحده مسموح، وهو لا يرفع عرض المستند أصلًا.
 *  2. حالتا القشرة: ≥921 شريط جانبي دائم + ترويسة؛ ≤920 برغر بلا شريط
 *     سفلي، ودرجٌ بستارة يفتح ويُغلق (نقرة الستارة وEscape مع إعادة
 *     التركيز إلى البرغر).
 *  3. سكة الحاسوب المطموسة/الموسّعة: html[data-sidebar-collapsed]،
 *     عرض 78⇄300، aria-label في المطموس، Ctrl+B، الثبات عبر إعادة
 *     التحميل (zustand persist ula-ui).
 *  4. صدق المسار النشط: ‏.nav-item.on واحدة بالضبط بعنوانها في الشريط
 *     والترويسة وdocument.title (nav.ts مصدرًا واحدًا) + استعادة
 *     التمرير عند الرجوع (مراقب POP المحدود ~1s).
 *  5. لغة الطبقات العلوية: قائمة المستخدم (Escape يعيد التركيز)، لوحة
 *     الأوامر ⌘K (فتح/كتابة تُصفّي/Escape)، وCtrl+B بلا أثر واللوحة
 *     مفتوحة (تعطيل الأوتار عبر overlayStack).
 *  6. ثبات السمة عبر مبدّل الشريط الجانبي + البقاء بعد إعادة التحميل.
 *  7. المرور بلوحة المفاتيح فقط: رابط التخطي أول وقفة، Enter يقفز إلى
 *     #main-content، عناصر التنقل قابلة للوصول، حلقة :focus-visible ظاهرة.
 *  8. الحركة المخفّضة: الدرج يُفتح ويُغلق فورًا (حزام 0.01ms) وصفر
 *     أنيميشن جارٍ على القشرة.
 *
 * لقطات الإثبات (16 إطارًا) تُكتب في audits/evidence/r305-shell/ مع
 * README.md عربيًا يشرح ما يثبته كل إطار.
 *
 * فجوة موثّقة بصدق: دور OWNER مقصود خارج التركيبة (عرف المستودع —
 * جولات OWNER مسحُ تدقيق فقط، والتركيبة e2eRole لا تُقدّمه).
 */
import { test, expect } from './fixtures/e2e';
import { type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/* ─── مجلد الإثبات ─────────────────────────────────────────────── */
const EVIDENCE_DIR = path.resolve(process.cwd(), '..', 'audits', 'evidence', 'r305-shell');

async function snap(page: Page, name: string): Promise<void> {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  await page.screenshot({ path: path.join(EVIDENCE_DIR, name) });
}

/* ─── فحص الفيض الأفقي (بوابة المستند) ──────────────────────────── */
async function assertNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const result = await page.evaluate(() => {
    const doc = document.documentElement;
    const vw = window.innerWidth;
    const offenders: string[] = [];
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      const r = el.getBoundingClientRect();
      if (r.right <= vw + 1 && r.left >= -1) continue;
      if (el.closest('.table-wrap')) continue; // سُلَّم التمرير المتعمَّد داخل الجداول مسموح
      const cs = getComputedStyle(el);
      // كروم ثابت التثبيت (الدرج المغلق بـtransform، الستارة، الحبة
      // العائمة) مثبّت على إطار العرض بلا مساهمة في فيض المستند.
      if (cs.position === 'fixed' || cs.position === 'sticky') continue;
      if (el.closest('nav.sidebar') && cs.transform !== 'none') continue;
      offenders.push(
        `${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')}` +
          ` L=${Math.round(r.left)} R=${Math.round(r.right)}`,
      );
    }
    return { scrollWidth: doc.scrollWidth, innerWidth: vw, offenders: offenders.slice(0, 8) };
  });
  const detail = result.offenders.length ? ` — offenders: ${result.offenders.join(' | ')}` : '';
  expect(
    result.scrollWidth,
    `${label}: documentElement.scrollWidth (${result.scrollWidth}) ≤ innerWidth (${result.innerWidth})${detail}`,
  ).toBeLessThanOrEqual(result.innerWidth);
}

/* ─── مساعدات القشرة ───────────────────────────────────────────── */
/* Terminal product rail dimensions in app-shell.css. Pin both rendered
 * states so a stuck, incorrectly sized or non-persistent rail still fails. */
const SIDEBAR_W_EXPANDED = 280;
const SIDEBAR_W_COLLAPSED = 76;

async function sidebarWidth(page: Page): Promise<number> {
  const box = await page.locator('nav.sidebar').boundingBox();
  return Math.round(box?.width ?? -1);
}

async function isCollapsed(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.hasAttribute('data-sidebar-collapsed'));
}

async function expectNoQuickNav(page: Page): Promise<void> {
  await expect(page.getByRole('navigation', { name: 'التنقّل السريع', exact: true, includeHidden: true })).toHaveCount(0);
  await expect(page.locator('.bottom-nav, .r404-dock-pill')).toHaveCount(0);
}

const BURGER = '.topbar-mobile-toggle';
const USER_TRIGGER = '.topbar-user-trigger';

/* ═══════════════════════════════════════════════════════════════
   المصفوفة — الطالب على كل العروض × النمطين (لا فيض + صدق الحالتين)
   ═══════════════════════════════════════════════════════════════ */
const STUDENT_WIDTHS = [320, 360, 390, 768, 1440] as const;
const STAFF_MATRIX = [
  { role: 'TEACHER', home: '/teacher/dashboard' },
  { role: 'ADMIN', home: '/admin/dashboard' },
  { role: 'QUALITY', home: '/quality/dashboard' },
] as const;
const STAFF_VIEWPORTS = [390, 1440] as const;
const THEMES = ['light', 'dark'] as const;

for (const width of STUDENT_WIDTHS) {
  for (const theme of THEMES) {
    const band = width <= 920 ? 'درج' : 'شريط دائم';
    test.describe(`STUDENT ${width}px ${theme} (${band})`, () => {
      test.use({
        e2eRole: 'STUDENT',
        themeSeed: theme,
        viewport: { width, height: 844 },
      });

      test(`لا فيض أفقي + حالة القشرة الصادقة (${band})`, async ({ page }) => {
        await page.goto('/student/dashboard');
        await expect(page.locator('h1.pf-page-title')).toBeVisible();
        await assertNoHorizontalOverflow(page, `STUDENT ${width}/${theme}`);

        const sidebar = page.locator('nav.sidebar');
        if (width >= 921) {
          // القشرة المكتتبية: شريط دائم + ترويسة؛ بلا برغر ولا شريط سفلي.
          await expect(sidebar).toBeVisible();
          await expect(page.locator('header.topbar')).toBeVisible();
          await expect(page.locator(BURGER)).toBeHidden();
          await expectNoQuickNav(page);
        } else {
          // شريط الجوال: البرغر ظاهر، بلا تنقّل سفلي، والدرج مغلق.
          await expect(page.locator(BURGER)).toBeVisible();
          await expectNoQuickNav(page);
          await expect(sidebar).toBeHidden();

          // فتح الدرج: برغر → درج + ستارة (لقطتا الإثبات في النمط الداكن).
          await page.locator(BURGER).click();
          await expect(sidebar).toBeVisible();
          await expect(page.locator('.sidebar-backdrop.show')).toBeAttached();
          await expectNoQuickNav(page);
          if (theme === 'dark') {
            if (width === 390) {
              await page.waitForTimeout(450); // slide 380ms — الإطار الحاسم مستقر
              await snap(page, `student-390-dark-drawer-open.png`);
              // الإطار الثاني يثبت الحالة المغلقة بلا شريط سفلي.
            }
          }

          // إغلاق بنقرة الستارة (RTL: الدرج يرسو يمينًا — انقر أقصى اليسار).
          await page.locator('.sidebar-backdrop.show').click({ position: { x: 24, y: 400 } });
          await expect(sidebar).toBeHidden();

          // إغلاق بـEscape مع إعادة التركيز إلى البرغر.
          await page.locator(BURGER).click();
          await expect(sidebar).toBeVisible();
          await page.keyboard.press('Escape');
          await expect(sidebar).toBeHidden();
          await expect(page.locator(BURGER)).toBeFocused();
        }

        // الإطار الداكن 390: الدرج مغلق ولا شريط سفلي بعد الفحوص.
        if (width === 390 && theme === 'dark') {
          await snap(page, `student-390-dark-no-dock.png`);
        }
      });
    });
  }
}

/* ═══════════════════════════════════════════════════════════════
   المصفوفة — الأدوار العاملة {390, 1440} × {فاتح، داكن}
   ═══════════════════════════════════════════════════════════════ */
for (const { role, home } of STAFF_MATRIX) {
  for (const width of STAFF_VIEWPORTS) {
    for (const theme of THEMES) {
      test.describe(`${role} ${width}px ${theme}`, () => {
        test.use({
          e2eRole: role,
          themeSeed: theme,
          viewport: { width, height: 844 },
        });

        test(`لا فيض أفقي + حالة القشرة الصادقة`, async ({ page }) => {
          await page.goto(home);
          await expect(page.locator('header.topbar')).toBeVisible();
          await assertNoHorizontalOverflow(page, `${role} ${width}/${theme}`);

          const sidebar = page.locator('nav.sidebar');
          if (width >= 921) {
            await expect(sidebar).toBeVisible();
            await expect(page.locator(BURGER)).toBeHidden();

            // لقطات 1440 لكل دور: الموسّع (فاتح) والمطموس (داكن).
            if (theme === 'light') {
              expect(await isCollapsed(page)).toBe(false);
              await expect(sidebar).toBeVisible();
              await page.waitForTimeout(300); // انتقال المسار الهيكلي
              await snap(page, `${role.toLowerCase()}-1440-light-expanded.png`);
            } else {
              await page.locator('.sidebar-collapse-btn').click();
              expect(await isCollapsed(page)).toBe(true);
              await snap(page, `${role.toLowerCase()}-1440-dark-collapsed.png`);
            }
          } else {
            await expect(page.locator(BURGER)).toBeVisible();
            await expectNoQuickNav(page);
            await expect(sidebar).toBeHidden();

            // لقطات 390 الداكنة: الدرج مغلق بلا شريط سفلي، ثم مفتوح.
            if (theme === 'dark') await snap(page, `${role.toLowerCase()}-390-dark-no-dock.png`);
            await page.locator(BURGER).click();
            await expect(sidebar).toBeVisible();
            await expect(page.locator('.sidebar-backdrop.show')).toBeAttached();
            await expectNoQuickNav(page);
            if (theme === 'dark') {
              await page.waitForTimeout(450);
              await snap(page, `${role.toLowerCase()}-390-dark-drawer-open.png`);
            }
            await page.keyboard.press('Escape');
            await expect(sidebar).toBeHidden();
            await expect(page.locator(BURGER)).toBeFocused();
          }
        });
      });
    }
  }
}

/* ═══════════════════════════════════════════════════════════════
   سكة الحاسوب الموسّعة/المطموسة — الطالب 1440
   ═══════════════════════════════════════════════════════════════ */
test.describe('السكّة المطموسة (الحاسوب ≥921)', () => {
  test.use({ e2eRole: 'STUDENT', themeSeed: 'light', viewport: { width: 1440, height: 844 } });

  test('الزر يبدّل data-sidebar-collapsed وعرض 280⇄76 وaria-label وCtrl+B والثبات', async ({ page }) => {
    await page.goto('/student/dashboard');
    await expect(page.locator('h1.pf-page-title')).toBeVisible();

    expect(await isCollapsed(page)).toBe(false);
    expect(await sidebarWidth(page)).toBe(SIDEBAR_W_EXPANDED);
    await page.locator('.sidebar-collapse-btn').click();
    await expect.poll(() => sidebarWidth(page)).toBe(SIDEBAR_W_COLLAPSED);

    // في المطموس: كل رابط يحمل aria-label (اسم محفوظ والعنوان المرئي مخفي).
    const firstItem = page.locator('.nav-item').first();
    const collapsedAria = await firstItem.getAttribute('aria-label');
    expect(collapsedAria, 'المطموس: aria-label على الروابط').toBeTruthy();

    // الزر يوسّع: تزول السمة ويعود العرض إلى 280 وتُرفع aria-label.
    // (انتقال المسار الهيكلي المُصرّح به يحرّك المسار — انتظر استقراره.)
    await page.locator('.sidebar-collapse-btn').click();
    expect(await isCollapsed(page)).toBe(false);
    await expect
      .poll(sidebarWidth.bind(null, page), { timeout: 3000, message: 'السكّة تستقر موسّعة (280px)' })
      .toBe(SIDEBAR_W_EXPANDED);
    await expect(firstItem).not.toHaveAttribute('aria-label');

    // الثبات: التوسعة تبقى بعد إعادة التحميل (ula-ui persist).
    await page.reload();
    await expect(page.locator('h1.pf-page-title')).toBeVisible();
    expect(await isCollapsed(page)).toBe(false);
    expect(await sidebarWidth(page)).toBe(SIDEBAR_W_EXPANDED);

    // Ctrl+B يُرجع الطيّ — ثم يبقى مطموسًا بعد إعادة التحميل أيضًا.
    await page.keyboard.press('Control+b');
    expect(await isCollapsed(page)).toBe(true);
    await expect
      .poll(sidebarWidth.bind(null, page), { timeout: 3000, message: 'السكّة تستقر مطموسة (76px)' })
      .toBe(SIDEBAR_W_COLLAPSED);
    await page.reload();
    await expect(page.locator('h1.pf-page-title')).toBeVisible();
    expect(await isCollapsed(page)).toBe(true);
  });
});

/* ═══════════════════════════════════════════════════════════════
   صدق المسار النشط + استعادة التمرير عند الرجوع — الطالب 1440
   ═══════════════════════════════════════════════════════════════ */
test.describe('المسار النشط واستعادة التمرير', () => {
  /* شاشة قصيرة الارتفاع عمدًا: لوحة الطالب شبكة مضغوطة عند 1440×844
     (سُلّم تمرير ~193px فقط) — عند 600px يصبح السُّلّم معنويًا (~400px)
     ويبقى النطاق ≥921 (سكة دائمة). */
  test.use({ e2eRole: 'STUDENT', themeSeed: 'light', viewport: { width: 1280, height: 600 } });

  test('علامة نشطة واحدة بعنوانها في الشريط والترويسة والتبويب، والرجوع يستعيد التمرير', async ({ page }) => {
    // 1) التحميل المباشر على وجهة الدور: علامة واحدة بالضبط.
    await page.goto('/student/courses');
    await expect(page.locator('h1.pf-page-title')).toBeVisible();

    const active = page.locator('.nav-item.on');
    await expect(active).toHaveCount(1);
    await expect(active).toContainText('مقرّراتي الدراسية');

    // r404 W1 (breadcrumb trail): the topbar carries home › group › page
    // as the quiet LOCATION read — the page name rides the crumb, while
    // the h1 in the content stays THE single visible title (the crumb is
    // not a second title). The TAB still reads nav.ts's label.
    await expect(page.locator('h1.pf-page-title')).toContainText('مقرّراتي الدراسية');
    await expect(page.locator('.r404-crumb-page')).toContainText('مقرّراتي الدراسية');
    await expect(page).toHaveTitle('مقرّراتي الدراسية · أُلارا');

    // 2) الرجوع يستعيد التمرير على صفحة طويلة (مراقب POP المحدود ~1s).
    await page.goto('/student/dashboard');
    await expect(page.locator('h1.pf-page-title')).toBeVisible();
    // The resolved dashboard only: the semester section is absent from the
    // loading mirror, and exactly one heading is on the page to mark below.
    const dashRoot = page.locator('.r404-dash');
    await expect(dashRoot.locator('section.dash-section[aria-label="الفصل الدراسي"]')).toBeVisible();
    await expect(dashRoot.locator('h1.pf-page-title')).toHaveCount(1);
    await expect(dashRoot.locator('h1.pf-page-title')).toContainText('لوحة التحكم');
    // اكتمال ارتفاع الصفحة شرط الفحص الحقيقي (بيانات mock بعد Suspense).
    await expect
      .poll(() => page.evaluate(() => {
        const el = document.querySelector<HTMLElement>('.content');
        return el ? el.scrollHeight - el.clientHeight : 0;
      }), { timeout: 6000, message: 'لوحة الطالب صفحة طويلة فعليًا' })
      .toBeGreaterThan(250);

    const y = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('.content');
      if (!el) return 0;
      const max = el.scrollHeight - el.clientHeight;
      const target = Math.min(600, Math.max(0, max));
      el.scrollTop = target;
      return target;
    });
    expect(y, 'لوحة الطالب تتسع لتمرير معنوي').toBeGreaterThan(250);
    // The sections revealed by this scroll rise 6px into place, and the
    // scroller can follow by a few px (600 read as 606 in CI). The hook stores
    // the live scrollTop on navigate-away, so wait until it holds still and
    // expect Back to restore that value.
    let left = -1;
    await expect
      .poll(async () => {
        const [first, second] = await page.evaluate(async () => {
          const el = document.querySelector<HTMLElement>('.content')!;
          const before = el.scrollTop;
          await new Promise((resolve) => setTimeout(resolve, 300));
          return [before, el.scrollTop];
        });
        left = second!;
        return first === second && Math.abs(left - y) <= 10;
      }, { timeout: 10_000 })
      .toBe(true);

    // Mark the one resolved dashboard heading. After Back the old DOM can still
    // be shown (scrollTop 600) before the destination commits, so the restore
    // poll below only accepts a heading without the mark.
    const marked = await page.evaluate(() => {
      const heads = document.querySelectorAll('.r404-dash h1.pf-page-title');
      heads.forEach((h) => h.setAttribute('data-pre-nav', '1'));
      return heads.length;
    });
    expect(marked, 'one resolved dashboard heading marked').toBe(1);
    await page.getByRole('link', { name: 'مقرّراتي الدراسية' }).click();
    await expect(page).toHaveURL(/\/student\/courses$/);
    await expect(page.locator('h1.pf-page-title')).toBeVisible();
    await expect(page.locator('h1.pf-page-title:not([data-pre-nav])')).toContainText('مقرّراتي الدراسية');

    await page.goBack();
    await expect(page).toHaveURL(/\/student\/dashboard$/);
    // المراقب المحدود يعيد التطبيق حتى ~60 إطارًا — تحت حمل CI قد
    // يتجاوز 60 إطار 2500ms (CI خضراء أثبتت 4.3s للمسار نفسه)، فالنافذة
    // 4000ms تغطي الإطار الواحد البطيء دون إضعاف التثبيت (±60px كما هو).
    // R337: نافذة 4000ms كانت تحدّ قدَم المراقب نفسه — المسار قاس 4.3s
    // في CI خضراء سابقًا، ووصل الحد مرة أخرى في 5327cb3f (كلا المحاولتين
    // انتهتا بالتايم-آوت على waitForFunction فقط، والاختبار يمر محليًا
    // 3/3 تحت حمل عاملَين). النافذة 15000ms تُبقي التثبيت كما هو (±60px)
    // وتفصل بين «الاستعادة بطيئة تحت الحمل» و«الاستعادة مفقودة»: على صندوق
    // 2-CPU تمرّ منفردة 4/4 وتفشل داخل الحزمة الكاملة، وفي CI سقطت مرتين
    // على waitForFunction وحده دون أن يفشل التأكيد نفسه — الرصد يُعيد
    // التطبيق حتى ~60 إطارًا، وإطار واحد بطيء يبتلع النافذة القديمة.
    // السقف الفعلي هو timeouts.playwright (45s) لا هذه النافذة.
    // r363: النافذة 15000 → 30000ms — سقطت على 022f5db و4e07f98
    // (المرتين أعاد المحاولةُ نفسها النجاح في ~4s؛ الحزمة الكاملة على
    // عاملَي CI تُبطئ الاستعادة خلف النافذة — التثبيت ±60px يفصل
    // «البطء» عن «الفقد» كما هو).
    // r377 deterministic: same ±60 predicate, polled until the data
    // actually arrives (the hook now re-applies until honored, so the
    // position is unavoidable). Polling survives a starved frame where
    // a single waitForFunction deadlined — the fix is early-height
    // arrival, not a longer timeout.
    // One atomic check, same +-60 band and 20 s deadline: the dashboard for THIS
    // Back is resolved (its semester section exists), its heading is fresh (no
    // pre-nav mark), the scroll range can hold the target, and the scroller is
    // inside the band. The marked pre-transition 600, a pending skeleton and a
    // resolved page still at 0 all fail it; real non-restoration fails until
    // the deadline.
    await expect
      .poll(() => page.evaluate((target) => {
        const root = document.querySelector('.r404-dash');
        const el = document.querySelector<HTMLElement>('.content');
        const h1 = root?.querySelector('h1.pf-page-title');
        const resolved = !!root?.querySelector('section.dash-section[aria-label="الفصل الدراسي"]');
        const fresh = !!h1 && !h1.hasAttribute('data-pre-nav') && location.pathname === '/student/dashboard';
        const top = el ? el.scrollTop : -1;
        return {
          committed: resolved && fresh,
          canHold: !!el && el.scrollHeight - el.clientHeight >= target,
          inBand: top >= target - 60 && top <= target + 60,
        };
      }, left), { timeout: 20_000 })
      .toEqual({ committed: true, canHold: true, inBand: true });
    const restored = await page.evaluate(() => document.querySelector<HTMLElement>('.content')?.scrollTop ?? -1);
    expect(Math.abs(restored - left), `التمرير استُعيد (${restored} ≈ ${left})`).toBeLessThanOrEqual(60);
  });
});

/* ═══════════════════════════════════════════════════════════════
   لغة الطبقات العلوية — الطالب 1440 (فاتح)
   ═══════════════════════════════════════════════════════════════ */
test.describe('الطبقات العلوية: قائمة المستخدم ولوحة الأوامر', () => {
  test.use({ e2eRole: 'STUDENT', themeSeed: 'light', viewport: { width: 1440, height: 844 } });

  test('قائمة المستخدم: Escape يغلق ويعيد التركيز إلى المُطلِق', async ({ page }) => {
    await page.goto('/student/dashboard');
    await expect(page.locator('h1.pf-page-title')).toBeVisible();

    await page.locator(USER_TRIGGER).click();
    const menu = page.getByRole('menu', { name: 'قائمة حساب المستخدم' });
    await expect(menu).toBeVisible();
    await expect(page.locator(USER_TRIGGER)).toHaveAttribute('aria-expanded', 'true');
    await snap(page, `student-1440-light-user-menu-open.png`);

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(page.locator(USER_TRIGGER)).toBeFocused();
    await expect(page.locator(USER_TRIGGER)).toHaveAttribute('aria-expanded', 'false');
  });

  test('لوحة الأوامر ⌘K: فتح/تصفية بالكتابة/Escape، وCtrl+B مُعطَّل واللوحة مفتوحة', async ({ page }) => {
    await page.goto('/student/dashboard');
    await expect(page.locator('h1.pf-page-title')).toBeVisible();

    const collapsedBefore = await isCollapsed(page);
    await page.keyboard.press('Control+K');
    const input = page.getByRole('combobox', { name: 'الأوامر والبحث' });
    await expect(input).toBeVisible();
    await expect(input).toBeFocused();

    // الكتابة تُصفّي: قسم المقررات يظهر بنتيجة النقل الوهمي.
    await input.fill('خوارزم');
    const coursesSection = page.locator('.search-section', { hasText: 'مقررات' });
    await expect(coursesSection).toBeVisible();
    await expect(coursesSection.getByRole('option', { name: /مقدمة في الخوارزميات/ })).toBeVisible();
    await snap(page, `student-1440-light-palette-open.png`);

    // تعطيل الأوتار: Ctrl+B واللوحة مفتوحة لا يطوي السكّة ولا يغلق اللوحة.
    await page.keyboard.press('Control+b');
    await expect(input).toBeVisible(); // اللوحة ما تزال مفتوحة
    expect(await isCollapsed(page)).toBe(collapsedBefore);

    await page.keyboard.press('Escape');
    await expect(input).toBeHidden();
  });
});

/* ═══════════════════════════════════════════════════════════════
   ثبات السمة عبر مبدّل الشريط الجانبي — الطالب 1440
   ═══════════════════════════════════════════════════════════════ */
test.describe('ثبات السمة', () => {
  test.use({ e2eRole: 'STUDENT', themeSeed: 'dark', viewport: { width: 1440, height: 844 } });

  test('داكن مُبذور → مبدّل الشريط يقلبه فاتحًا ويبقى بعد إعادة التحميل', async ({ page }) => {
    await page.goto('/student/dashboard');
    await expect(page.locator('h1.pf-page-title')).toBeVisible();
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'dark');

    expect(await isCollapsed(page)).toBe(false);
    // r424-F5: the control is an acting radiogroup (options are role=radio).
    const themeGroup = page.getByRole('radiogroup', { name: 'السمة' });
    await expect(themeGroup).toBeVisible();
    await themeGroup.getByRole('radio', { name: 'فاتح', exact: true }).click();
    await expect(html).toHaveAttribute('data-theme', 'light');

    await page.reload();
    await expect(page.locator('h1.pf-page-title')).toBeVisible();
    await expect(html).toHaveAttribute('data-theme', 'light');
  });
});

/* ═══════════════════════════════════════════════════════════════
   المرور بلوحة المفاتيح فقط — الطالب 1440
   ═══════════════════════════════════════════════════════════════ */
test.describe('المرور بلوحة المفاتيح', () => {
  test.use({ e2eRole: 'STUDENT', themeSeed: 'light', viewport: { width: 1440, height: 844 } });

  test('رابط التخطي أول وقفة، Enter يقفز إلى #main-content، والتنقل يصل بحلقة تركيز ظاهرة', async ({ page }) => {
    await page.goto('/student/dashboard');
    await expect(page.locator('h1.pf-page-title')).toBeVisible();

    // أول Tab من الإقلاع البارد = رابط التخطي (التركيب الأول لا يُنقذ التركيز).
    await page.keyboard.press('Tab');
    await expect(page.locator('a.skip-link')).toBeFocused();

    // Enter يقفز إلى المحتوى بعد الشريط العلوي.
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();

    // عناصر التنقل قابلة للوصول بالتبويب، وحلقة :focus-visible ظاهرة.
    await page.reload();
    await expect(page.locator('h1.pf-page-title')).toBeVisible();
    await page.keyboard.press('Tab'); // رابط التخطي
    await page.keyboard.press('Tab'); // زر طيّ السكّة
    await page.keyboard.press('Tab'); // أول عنصر تنقّل
    await expect
      .poll(() => page.evaluate(() => {
        const active = document.activeElement as HTMLElement | null;
        return active != null && active.closest('nav.sidebar') != null && active.classList.contains('nav-item');
      }), { timeout: 3000 })
      .toBe(true);
    const ringVisible = await page.evaluate(() =>
      document.activeElement != null &&
      document.activeElement.matches(':focus-visible') &&
      getComputedStyle(document.activeElement).outlineStyle !== 'none',
    );
    expect(ringVisible, 'حلقة :focus-visible على عنصر تنقّل').toBe(true);
  });
});

/* ═══════════════════════════════════════════════════════════════
   الحركة المخفّضة — الطالب 390 (درج فوري، صفر أنيميشن جارٍ)
   ═══════════════════════════════════════════════════════════════ */
test.describe('الحركة المخفّضة', () => {
  test.use({
    e2eRole: 'STUDENT',
    themeSeed: 'dark',
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });

  test('الدرج فوري بلا انتقال ولا أنيميشن جارٍ على القشرة', async ({ page }) => {
    await page.goto('/student/dashboard');
    await expect(page.locator('h1.pf-page-title')).toBeVisible();

    // حزام 0.01ms يطوي انتقال الدرج إلى فوري.
    const drawerDuration = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('nav.sidebar');
      return el ? getComputedStyle(el).transitionDuration : 'missing';
    });
    expect(parseFloat(drawerDuration), 'انتقال الدرج تحت RM ≈ 0').toBeLessThan(5);

    await page.locator(BURGER).click();
    await expect(page.locator('nav.sidebar')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('nav.sidebar')).toBeHidden();

    // صفر أنيميشن «غير مطفأ» — ساعة الصفحة مجمّدة (FIXED_NOW) فلا يتقدّم
    // زمن الحركة أصلًا، لذا المقياس الصادق ليس playState (يبقى running
    // للأبد تحت الساعة المجمّدة) بل مدة الحركة المحسوبة نفسها: كل ما
    // يجري يجب أن يكون 0.01ms بمكرّر منتهٍ (حزام الحركة المخفّضة).
    const unfrozen = await page.evaluate(() =>
      document.getAnimations()
        .filter((a) => a.playState === 'running')
        .filter((a) => {
          const t = a.effect?.getComputedTiming();
          return !t || (t.duration as number) > 1 || t.iterations === Infinity;
        })
        .map((a) => {
          const el = (a.effect as unknown as { target?: Element } | null)?.target;
          if (!el) return a.constructor.name;
          const cs = getComputedStyle(el);
          return `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} anim=${cs.animationName} dur=${cs.animationDuration} iter=${cs.animationIterationCount}`;
        }),
    );
    expect(unfrozen, 'لا أنيميشن غير مطفأ (بقية الحزام 0.01ms) تحت RM').toEqual([]);
  });
});
