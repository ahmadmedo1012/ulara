/* Live-measurement probe for the r412 shell defects (sidebar shadow + dark ink panel).
 * Re-measures the r411 findings: active-row seat shadow, panel ground,
 * theme-toggle contrast, section hairlines, nav-badge — light/dark × 1440/390.
 */
import { test } from '@playwright/test';
import { installMockApi, seedSession, STUDENT_USER } from '/home/rh2011/Projects/ULARA - اولارا/ulara/frontend/tests/e2e/fixtures/mock-transport';
import fs from 'node:fs';

const OUT = '/tmp/ulara-probe/out';

type Row = Record<string, string | number>;

async function probeShell(page: import('@playwright/test').Page): Promise<Row> {
  return page.evaluate(() => {
    const cs = (el: Element | null, pseudo?: string) =>
      el ? getComputedStyle(el, pseudo ?? null) : null;
    const pick = (s: CSSStyleDeclaration | null, props: string[]) => {
      const out: Record<string, string> = {};
      if (!s) return out;
      for (const p of props) out[p] = s.getPropertyValue(p);
      return out;
    };
    const q = <T extends Element = Element>(sel: string) => document.querySelector<T>(sel);

    const sidebar = q('.has-shell > .sidebar');
    const pill = q('.has-shell .sb-pill');
    const activeRow = q('.has-shell .nav-item.on, .has-shell .nav-item[aria-current="page"]');
    const activeIcon = q('.has-shell .nav-item.on .nav-icon');
    const sectionLabel = q('.has-shell .nav-section-label');
    const badge = q('.has-shell .nav-badge');
    const themeToggle = q('.sidebar .theme-toggle');
    const themeOptions = Array.from(document.querySelectorAll<HTMLElement>('.sidebar .theme-toggle-option'));
    const footer = q('.sidebar-footer') ?? q('.sidebar .sidebar-user');

    const pillStyle = cs(pill);
    const sidebarStyle = cs(sidebar);
    const labelAfter = cs(sectionLabel, '::after');
    const labelBefore = cs(sectionLabel, '::before');

    // contrast helper (WCAG) computed in-page
    const lum = (rgb: number[]): number => {
      const [r, g, b] = rgb.map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const parse = (c: string): number[] | null => {
      const m = c.match(/rgba?\(([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+))?\)/);
      if (!m) return null;
      return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
    };
    const over = (fg: number[], bg: number[]): number[] => {
      const a = fg[3];
      return fg.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a));
    };
    const contrast = (fgRaw: string, bgRaw: string): number | string => {
      const fg = parse(fgRaw);
      const bg = parse(bgRaw);
      if (!fg || !bg) return 'n/a(' + fgRaw + ' on ' + bgRaw + ')';
      const F = fg[3] < 1 ? over(fg, bg) : fg.slice(0, 3);
      const L1 = lum(F);
      const L2 = lum(bg.slice(0, 3));
      const [hi, lo] = L1 > L2 ? [L1, L2] : [L2, L1];
      return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
    };

    const theme = document.documentElement.getAttribute('data-theme');
    const toggleBg = cs(themeToggle)?.backgroundColor ?? '';
    const fill = activeRow ? activeRow.querySelector<HTMLElement>('.nav-fill') : null;
    const fillStyle = cs(fill);
    const pillRect = pill?.getBoundingClientRect();
    const fillRect = fill?.getBoundingClientRect();
    const rowRect = activeRow?.getBoundingClientRect();
    const rows: Row = {
      pillRect: pillRect ? [Math.round(pillRect.left), Math.round(pillRect.top), Math.round(pillRect.width), Math.round(pillRect.height)].join(',') : '',
      fillRect: fillRect ? [Math.round(fillRect.left), Math.round(fillRect.top), Math.round(fillRect.width), Math.round(fillRect.height)].join(',') : '',
      rowRect: rowRect ? [Math.round(rowRect.left), Math.round(rowRect.top), Math.round(rowRect.width), Math.round(rowRect.height)].join(',') : '',
      fillBg: fillStyle?.backgroundColor ?? '',
      fillShadow: fillStyle?.boxShadow ?? '',
      fillRadius: fillStyle?.borderRadius ?? '',
      theme,
      panelBg: sidebarStyle?.backgroundColor ?? '',
      panelShadow: sidebarStyle?.boxShadow ?? '',
      pillOpacity: pillStyle?.opacity ?? '',
      pillShadow: pillStyle?.boxShadow ?? '',
      pillBg: pillStyle?.backgroundColor ?? '',
      pillRadius: pillStyle?.borderRadius ?? '',
      activeRowBg: cs(activeRow)?.backgroundColor ?? '',
      activeRowColor: cs(activeRow)?.color ?? '',
      activeIconColor: cs(activeIcon)?.color ?? '',
      sectionLabelColor: cs(sectionLabel)?.color ?? '',
      sectionAfterBg: labelAfter?.backgroundColor ?? labelAfter?.background ?? '',
      sectionTickBg: labelBefore?.backgroundColor ?? '',
      badgeColor: cs(badge)?.color ?? '',
      badgeBg: cs(badge)?.backgroundColor ?? '',
      badgeBorder: cs(badge)?.borderColor ?? '',
      badgeShadow: cs(badge)?.boxShadow ?? '',
      toggleBg,
      activeThemeOption: (() => {
        const el = themeOptions.find((o) => o.classList.contains('is-active'));
        if (!el) return 'none-found';
        const s = cs(el);
        return contrast(s?.color ?? '', s?.backgroundColor ?? (toggleBg || 'rgba(0, 0, 0, 0)')) + ' | color=' + (s?.color ?? '') + ' bg=' + (s?.backgroundColor ?? '');
      })(),
      idleThemeOption: (() => {
        const el = themeOptions.find((o) => !o.classList.contains('is-active'));
        if (!el) return 'none-found';
        const s = cs(el);
        return contrast(s?.color ?? '', s?.backgroundColor ?? (toggleBg || 'rgba(0, 0, 0, 0)')) + ' | color=' + (s?.color ?? '') + ' bg=' + (s?.backgroundColor ?? '');
      })(),
      footerUserColor: (() => {
        const name = q('.sidebar .sidebar-user-name') ?? footer;
        const s = cs(name);
        return s ? contrast(s.color, sidebarStyle?.backgroundColor ?? '') : 'n/a';
      })(),
      navGroupSeparator: cs(q('.nav-group + .nav-group'))?.borderTopColor ?? '',
    };
    return rows;
  });
}

for (const theme of ['light', 'dark'] as const) {
  for (const vp of [{ w: 1440, h: 900 }, { w: 390, h: 844 }]) {
    test(`probe shell ${theme} ${vp.w}x${vp.h}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
      await installMockApi(ctx);
      await seedSession(ctx, STUDENT_USER, { theme });
      const page = await ctx.newPage();
      await page.goto('/student/dashboard');
      await page.waitForSelector('.has-shell .nav-item.on', { state: 'attached', timeout: 20000 });
      await page.waitForTimeout(1200); // pill spring + route transition settle
      const rows = await probeShell(page);
      fs.mkdirSync(OUT, { recursive: true });
      fs.writeFileSync(`${OUT}/shell-${theme}-${vp.w}.json`, JSON.stringify(rows, null, 2));
      await page.screenshot({ path: `${OUT}/shell-${theme}-${vp.w}.png`, fullPage: false });
      if (vp.w === 390) {
        // the drawer holds the rail on phone — open it for the evidence shot
        await page.getByRole('button', { name: 'فتح القائمة', exact: true }).click();
        await page.waitForTimeout(800);
        await page.screenshot({ path: `${OUT}/shell-${theme}-${vp.w}-drawer.png`, fullPage: false });
      }
      await ctx.close();
    });
  }
}
