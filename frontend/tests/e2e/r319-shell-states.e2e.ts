/**
 * r319-shell-states.e2e.ts — B1/B1b paired-state + shell grammar gate (c1-A).
 *
 * يثبّت إصلاح «الشبح الباهت» الذي رصده المالك على آيفون حقيقي:
 * نقرة على صفّ الدرج («مقرّراتي الدراسية») جعلت النص غير مرئي —
 * layout.css غسل الصف حبرًا كاملًا (خلفية فحمية + تسمية ورقية)، ثم
 * polish.css أعاد تعريف الخلفية وحدها (رمادي فاتح) — فتركّبت الحالتان
 * إلى تسمية ورقية على خلية رمادية ≈1.1:1، و`:hover` يلتصق بعد اللمسة.
 *
 * THE MATRIX: iPhone-13 context (390×844, isMobile, hasTouch) + CDP
 * hover:none/pointer:coarse emulation, STUDENT, light AND dark.
 *
 *  1. B1 — the wash guard: under (hover: none) a REAL :hover (mouse
 *     hover, and a TAP with sticky hover) must NOT paint any wash —
 *     the row keeps its at-rest pair; every .nav-item label computes
 *     ≥4.5:1 against its effective background in every probed state.
 *  2. B1b — the drawer IS the sheet: opaque paper, 100dvh, hairline
 *     rows (radius 0, ≥44px), mono [01] gutter indexes, aligned
 *     start gutters, plain-paper brand cell, ink scrim (58% ink light /
 *     78% paper dark — the r435 night-veil cure: the veil rides the
 *     theme's own --w-paper so the dark page dims INTO the dark ground
 *     instead of washing to a cool gray beside the warm cream panel), 44px square close, tour label visible, ALL
 *     groups reachable (the scroller contains them — «المصفوفة
 *     التعليمية» never clipped).
 *  3. B1b — the bottom dock: opaque paper (alpha 1), 1px structural
 *     top hairline, square cells + inter-cell hairlines, active =
 *     ink label + 2px accent TOP rule + filled ink icon (no pill),
 *     content padding reserves the dock height.
 *  4. B1b — the avatar: square ink cell (radius 0, mono initials,
 *     on-palette ground — the blue #3b82f6 the fixture user carries
 *     must NOT render).
 *
 * WHY A MANUAL CONTEXT: the shared fixture's context factory forwards
 * a fixed option set (viewport/locale/colorScheme/reducedMotion) and
 * cannot carry `hasTouch`/`isMobile`; this spec needs the device
 * descriptor + CDP media-feature emulation, so it reuses the fixture
 * CORPUS (seedSession + installMockApi + the fixed clock) at the
 * context level instead of the fixture's context wrapper. Same
 * hermetic transport, same seeded session — no backend, no network.
 */
import { test as base, expect, devices } from '@playwright/test';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { FIXED_NOW_ISO, STUDENT_USER } from './fixtures/api-fixtures';
import { installMockApi, seedSession } from './fixtures/mock-transport';
import { R369_RADII } from './fixtures/r369-radii';

const BASE_URL = process.env.ULARA_E2E_BASE_URL ?? 'http://localhost:5173';
/* Evidence frames — the R319 board's owner-screenshot re-shoot mandate. */
const EVIDENCE_DIR = path.resolve(process.cwd(), '..', 'audits', 'evidence', 'r319-shell');
const THEMES = ['light', 'dark'] as const;
/* r438 re-pin (wave 1's C2 re-key, completed here): the phone frame
   ground is the r436 C2 rail — the drawer sheet AND the bottom dock
   both paint --w-paper-2 (light #F4ECDC / dark #1B1733). The r404
   theme-inverted ink frame (light #1E1A3C / dark #F5EFE2) retired with
   the r436 C2 ruling (one warm paper family, both themes). Same
   assertion strength — exact opaque rgb equality. (The ios suite's
   contracts re-keyed the identical seats in 648f4a70 and pass 8/8;
   measured exact at 390, both themes, drawer open + dock live.) */
const INK: Record<(typeof THEMES)[number], string> = {
  light: 'rgb(244, 236, 220)',
  dark: 'rgb(27, 23, 51)',
};

/* ─── WCAG contrast math (real in-page functions, computed values) ─── */

async function contrast(page: Page, fg: string, bg: string): Promise<number> {
  return page.evaluate(
    (pair) => {
      const parse = (s: string) => {
        const m = /rgba?\(([^)]+)\)/.exec(s);
        if (m) {
          const p = m[1]!.split(',').map((x) => parseFloat(x));
          return { r: p[0]!, g: p[1]!, b: p[2]! };
        }
        /* color(srgb r g b / a): composite over the drawer sheet */
        const c = /color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)/.exec(s);
        if (!c) return null;
        const a = c[4] === undefined ? 1 : parseFloat(c[4]);
        const nav = document.querySelector('nav.sidebar');
        const bm = nav ? /rgba?\(([^)]+)\)/.exec(getComputedStyle(nav).backgroundColor) : null;
        const bp = bm ? bm[1]!.split(',').map((x) => parseFloat(x)) : [255, 255, 255];
        const ch = (v: string, i: number) => Math.round(parseFloat(v) * 255 * a + bp[i]! * (1 - a));
        return { r: ch(c[1]!, 0), g: ch(c[2]!, 1), b: ch(c[3]!, 2) };
      };
      const lum = (c: { r: number; g: number; b: number }) => {
        const n = [c.r, c.g, c.b].map((v) => {
          const cs = v / 255;
          return cs <= 0.03928 ? cs / 12.92 : Math.pow((cs + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * n[0]! + 0.7152 * n[1]! + 0.0722 * n[2]!;
      };
      const f = parse(pair.fg);
      const b = parse(pair.bg);
      if (!f || !b) return -1;
      const l1 = lum(f);
      const l2 = lum(b);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    },
    { fg, bg },
  );
}

interface RowState {
  text: string;
  on: boolean;
  bg: string;
  fg: string;
  ratio: number;
}

/** The row's EFFECTIVE ground: its own bg if painted, else the drawer's. */
async function rowStates(page: Page): Promise<RowState[]> {
  const rows = await page.evaluate(() => {
    const drawerBg = getComputedStyle(document.querySelector('nav.sidebar')!).backgroundColor;
    return [...document.querySelectorAll('.sidebar .nav-item')].map((el) => {
      const cs = getComputedStyle(el);
      const label = el.querySelector('.nav-label');
      const fg = getComputedStyle((label ?? el) as Element).color;
      const own = cs.backgroundColor;
      const painted = own !== 'rgba(0, 0, 0, 0)';
      /* R326 fill-aware ground (the R325 P2.3 fill-wipe): the ACTIVE
       * row paints its ink slab as a child (.nav-fill) — the row's own
       * ground stays transparent by design. Without this the active
       * row reads paper-on-paper 1:1 while the user sees paper-on-ink. */
      let bg = painted ? own : '';
      if (!bg) {
        /* R412 pill-aware ground (the r404 §4 travelling amber .sb-pill):
         * the ACTIVE row rides the pill as its painted ground — the row's
         * own paint stays transparent. Without this leg the active row
         * reads ink-on-ink ≈1:1 while the user sees ink-on-amber (the
         * ios suite's exact probe gap, fixed there in 5bf23f71). */
        const active = el.classList.contains('on') || el.getAttribute('aria-current') === 'page';
        const pill = document.querySelector('.sb-pill');
        if (active && pill) {
          const pcs = getComputedStyle(pill);
          const pr = pill.getBoundingClientRect();
          const rr = el.getBoundingClientRect();
          const covers = !(pr.right <= rr.left || pr.left >= rr.right || pr.bottom <= rr.top || pr.top >= rr.bottom);
          if (covers && parseFloat(pcs.opacity) >= 0.5) bg = pcs.backgroundColor;
        }
      }
      if (!bg) {
        const fill = el.querySelector('.nav-fill');
        if (fill) {
          const fb = getComputedStyle(fill).backgroundColor;
          const t = getComputedStyle(fill).transform;
          const m = /matrix\(([\d.eE+-]+),/.exec(t);
          const sx = m ? Math.abs(parseFloat(m[1]!)) : t === 'none' ? 1 : 0;
          if (fb !== 'rgba(0, 0, 0, 0)' && sx >= 0.5) bg = fb;
        }
      }
      if (!bg) bg = drawerBg;
      return {
        text: label?.textContent ?? '',
        on: el.classList.contains('on'),
        bg,
        fg,
      };
    });
  });
  const out: RowState[] = [];
  for (const r of rows) {
    out.push({ ...r, ratio: await contrast(page, r.fg, r.bg) });
  }
  return out;
}

async function drawerBg(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.querySelector('nav.sidebar')!).backgroundColor);
}

/* ─── the iPhone context builder ──────────────────────────────────── */

async function iphoneSuite(browser: Browser, theme: (typeof THEMES)[number]): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    baseURL: BASE_URL,
    locale: 'ar-LY',
    timezoneId: 'UTC',
  });
  // Skip the entrance loader + stub cores up (the shared fixture's
  // init script, same reasons — deterministic task-focused boot).
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem('ulara-intro-skip', '1');
      try {
        Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', {
          configurable: true,
          get: () => 8,
        });
      } catch { /* non-configurable engine */ }
    } catch { /* storage denied */ }
  });
  await seedSession(context, STUDENT_USER, { theme });
  await installMockApi(context, { sessionUser: STUDENT_USER });
  const page = await context.newPage();
  await page.clock.setFixedTime(FIXED_NOW_ISO);
  // THE TOUCH GRAMMAR: the owner's device matches (hover: none) and
  // (pointer: coarse) — the media the wash guard keys on. CDP is
  // chromium-only; this spec runs the e2e (chromium) project.
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'hover', value: 'none' },
      { name: 'pointer', value: 'coarse' },
    ],
  });
  return { context, page };
}

async function openDrawer(page: Page): Promise<void> {
  await page.goto('/student/dashboard');
  await expect(page.locator('h1.pf-page-title')).toBeVisible({ timeout: 20000 });
  await page.click('.topbar-mobile-toggle');
  await expect(page.locator('nav.sidebar.open')).toBeVisible();
  // the slide-in spring settles before geometry reads
  await page.waitForTimeout(600);
}

/** The «مقرّراتي الدراسية» row — the owner's exact ghost row. */
const GHOST_ROW_TEXT = 'مقرّراتي الدراسية';

async function ghostRowState(page: Page): Promise<{ bg: string; fill: string | null; fg: string; pill: string | null }> {
  return page.evaluate((needle) => {
    const el = [...document.querySelectorAll('.sidebar .nav-item')].find((n) =>
      n.textContent?.includes(needle),
    )!;
    const label = el.querySelector('.nav-label')!;
    /* R326 fill-aware: the landed .nav-fill slab (the R325 active-row
     * ink wipe) — null when the wipe hasn't landed. */
    let fill: string | null = null;
    const fillEl = el.querySelector('.nav-fill');
    if (fillEl) {
      const fb = getComputedStyle(fillEl).backgroundColor;
      const t = getComputedStyle(fillEl).transform;
      const m = /matrix\(([\d.eE+-]+),/.exec(t);
      const sx = m ? Math.abs(parseFloat(m[1]!)) : t === 'none' ? 1 : 0;
      if (fb !== 'rgba(0, 0, 0, 0)' && sx >= 0.5) fill = fb;
    }
    /* R412: the tapped row becomes active and rides the amber pill —
       the pill IS its effective ground (the fill slab underneath is the
       retired ink wipe; reading it gives ink-on-amber fg ≈1:1). */
    const pill = document.querySelector('.sb-pill');
    let pillBg: string | null = null;
    if (pill) {
      const pcs = getComputedStyle(pill);
      const pr = pill.getBoundingClientRect();
      const rr = el.getBoundingClientRect();
      const covers = !(pr.right <= rr.left || pr.left >= rr.right || pr.bottom <= rr.top || pr.top >= rr.bottom);
      const active = el.classList.contains('on') || el.getAttribute('aria-current') === 'page';
      if (active && covers && parseFloat(pcs.opacity) >= 0.5) pillBg = pcs.backgroundColor;
    }
    return { bg: getComputedStyle(el).backgroundColor, fill, fg: getComputedStyle(label).color, pill: pillBg };
  }, GHOST_ROW_TEXT);
}

/* ═══════════════════════════════════════════════════════════════
   1. B1 — the paired-state contract on the drawer rows
   ═══════════════════════════════════════════════════════════════ */
for (const theme of THEMES) {
  base.describe(`B1 drawer row states @390 ${theme}`, () => {
    base(`touch device: every row ≥4.5:1 at rest, and NO wash on :hover (the pale-ghost bug) — ${theme}`, async ({ browser }) => {
      const { context, page } = await iphoneSuite(browser, theme);
      await openDrawer(page);

      // the emulation itself is part of the contract under test
      const media = await page.evaluate(() => ({
        hoverNone: matchMedia('(hover: none)').matches,
        fine: matchMedia('(hover: hover) and (pointer: fine)').matches,
      }));
      expect(media.hoverNone, '(hover: none) emulated').toBe(true);
      expect(media.fine, 'the wash guard media must NOT match').toBe(false);

      // at-rest: every label clears AA against its effective ground
      const rest = await rowStates(page);
      expect(rest.length, 'the student drawer renders its nav rows').toBeGreaterThan(8);
      for (const r of rest) {
        expect(
          r.ratio,
          `«${r.text}» at rest: ${r.fg} on ${r.bg} = ${r.ratio}:1 (≥4.5)`,
        ).toBeGreaterThanOrEqual(4.5);
      }

      // REAL :hover under (hover: none) — the sticky-hover mechanism:
      // the guard must keep the wash unloaded, so the hovered row
      // keeps its at-rest pair (the owner's exact ghost scenario).
      await page.locator('.sidebar .nav-item', { hasText: GHOST_ROW_TEXT }).first().hover();
      const hovered = await ghostRowState(page);
      expect(hovered.bg, 'hovered row paints NO wash under (hover: none)').toBe('rgba(0, 0, 0, 0)');
      const hoverGround = hovered.bg !== 'rgba(0, 0, 0, 0)' ? hovered.bg : hovered.pill ?? hovered.fill ?? (await drawerBg(page));
      const hoverRatio = await contrast(page, hovered.fg, hoverGround);
      expect(hoverRatio, `hovered «${GHOST_ROW_TEXT}» label ≥4.5:1 (was ≈1.1:1 before the fix)`).toBeGreaterThanOrEqual(4.5);

      // TAP the row (sticky hover on touch) — the owner's exact
      // gesture. The R325 fill-wipe may sweep the active slab in on
      // nav; let it land and read the fill-aware pair.
      await page.tap('.sidebar .nav-item', { position: { x: 100, y: 14 } });
      let tapped!: Awaited<ReturnType<typeof ghostRowState>>;
      let tapGround = '';
      let tapRatio = -1;
      for (let attempt = 0; attempt < 40 && tapRatio < 4.5; attempt += 1) {
        tapped = await ghostRowState(page);
        tapGround = tapped.bg !== 'rgba(0, 0, 0, 0)' ? tapped.bg : tapped.pill ?? tapped.fill ?? (await drawerBg(page));
        tapRatio = await contrast(page, tapped.fg, tapGround);
        if (tapRatio < 4.5) await page.waitForTimeout(100);
      }
      /* R369: the tapped row becomes the active page and paints the one amber
       * active tint (α .18); a sticky-hover ghost would be another paint. */
      expect(
        tapped.bg === 'rgba(0, 0, 0, 0)' || /^color\(srgb [\d. ]+\/ 0\.18\)$/.test(tapped.bg),
        `tapped row paints no sticky ghost wash — only the active tint (got ${tapped.bg})`,
      ).toBe(true);
      expect(tapRatio, `tapped «${GHOST_ROW_TEXT}» label ≥4.5:1 after the tap`).toBeGreaterThanOrEqual(4.5);

      await context.close();
    });
  });
}

/* ═══════════════════════════════════════════════════════════════
   2. B1b — the drawer IS the sheet (the reference menu grammar)
   ═══════════════════════════════════════════════════════════════ */
for (const theme of THEMES) {
  base.describe(`B1b drawer grammar @390 ${theme}`, () => {
    base(`full-bleed ink panel, hairline rows, [01] indexes, ink scrim, no clipped groups — ${theme}`, async ({ browser }) => {
      const { context, page } = await iphoneSuite(browser, theme);
      await openDrawer(page);

      const sheet = await page.evaluate(() => {
        const sidebar = document.querySelector('nav.sidebar')!;
        const cs = getComputedStyle(sidebar);
        const groups = [...document.querySelectorAll('.sidebar .nav-group')];
        const labels = [...document.querySelectorAll('.sidebar .nav-section-label')];
        const rows = [...document.querySelectorAll('.sidebar .nav-item')];
        const brand = document.querySelector('.sidebar-brand-mark')!;
        const close = document.querySelector('.sidebar-mobile-close')!;
        const tour = document.querySelector('.sidebar-tour-trigger')!;
        const scrim = document.querySelector('.sidebar-backdrop.show')!;
        const nav = document.querySelector('.sidebar-nav')!;
        // r351 A2 (Q1a): the sidebar identity block retired — the ONE
        // avatar lives in the topbar user trigger.
        const avatar = document.querySelector('.topbar-user-trigger .avatar')!;
        // start-gutter parity (RTL: the inline-START edge is the RIGHT edge).
        // Two levels: the BOX edges (brand row / heading / row share one
        // container inset) and the CONTENT edges (brand mark glyph vs the
        // row icon column — the shared 24px gutter from the sheet edge).
        const brandRow = document.querySelector('.sidebar-brand')!;
        const markR = brand.getBoundingClientRect().right;
        const brandRowR = brandRow.getBoundingClientRect().right;
        const secR = labels[0]!.getBoundingClientRect().right;
        const rowR = rows[0]!.getBoundingClientRect().right;
        const iconR = rows[0]!.querySelector('.nav-icon')!.getBoundingClientRect().right;
        const navScrollH = nav.scrollHeight;
        const navClientH = nav.clientHeight;
        nav.scrollTop = nav.scrollHeight;
        const last = groups[groups.length - 1]!;
        const dr = sidebar.getBoundingClientRect();
        const lr = last.getBoundingClientRect();
        // rendered-index probe: out-of-flow clones with/without the
        // ::before — the width delta IS the [01] glyph run. (The clones
        // must be abspos, NOT inline-block: the open drawer is a column
        // FLEX container, whose inline-block children blockify into
        // stretch-to-panel flex items — identical widths, delta 0. An
        // abspos box shrink-to-fits, so the ::before's glyph run lands
        // in the measure. Hidden: the probe never paints.)
        const probeA = labels[0]!.cloneNode(true) as HTMLElement;
        const probeB = labels[0]!.cloneNode(true) as HTMLElement;
        probeA.id = 'r319-idx-a';
        probeB.id = 'r319-idx-b';
        for (const p of [probeA, probeB]) {
          p.style.position = 'absolute';
          p.style.visibility = 'hidden';
          p.style.inlineSize = 'auto';
        }
        sidebar.appendChild(probeA);
        sidebar.appendChild(probeB);
        const probeStyle = document.createElement('style');
        probeStyle.textContent = '#r319-idx-b::before { content: none !important; }';
        document.head.appendChild(probeStyle);
        const wA = probeA.getBoundingClientRect().width;
        const wB = probeB.getBoundingClientRect().width;
        probeA.remove();
        probeB.remove();
        probeStyle.remove();
        return {
          drawerBg: cs.backgroundColor,
          drawerH: cs.height,
          viewportH: window.innerHeight,
          rowCount: rows.length,
          groupCount: groups.length,
          labelCount: labels.length,
          navScrollH,
          navClientH,
          firstRow: (() => {
            const s = getComputedStyle(rows[0]!);
            return { radius: s.borderRadius, minH: s.minHeight, h: s.height };
          })(),
          rowSep: getComputedStyle(rows[1]!).borderTopWidth,
          firstIndexContent: getComputedStyle(labels[0]!, '::before').content,
          secondIndexContent: getComputedStyle(labels[1]!, '::before').content,
          indexDeltaW: wA - wB,
          brandBg: getComputedStyle(brand).backgroundColor,
          brandBorder: getComputedStyle(brand).borderTopWidth,
          brandRowBorderBottom: getComputedStyle(brandRow).borderBottomWidth,
          close: (() => {
            const s = getComputedStyle(close);
            return { w: s.width, h: s.height, radius: s.borderRadius, border: s.borderTopWidth };
          })(),
          tourLabel: (tour.textContent ?? '').trim(),
          scrimBg: getComputedStyle(scrim).backgroundColor,
          avatar: (() => {
            const s = getComputedStyle(avatar);
            return { radius: s.borderRadius, bg: s.backgroundColor, color: s.color, font: s.fontFamily };
          })(),
          gutter: {
            brandRowR,
            secR,
            rowR,
            markR,
            iconR,
            boxBrandVsSec: Math.abs(brandRowR - secR),
            boxBrandVsRow: Math.abs(brandRowR - rowR),
            markVsIcon: Math.abs(markR - iconR),
          },
          lastGroupLabel: (labels[labels.length - 1]!.textContent ?? '').trim(),
          lastGroupBottom: lr.bottom,
          drawerBottom: dr.bottom,
        };
      });

      // the sheet: the opaque C2 rail — --w-paper-2, alpha 1 (r436 C2,
      // re-keyed from the retired r404 §6b ink frame; never the 0.86
      // chrome glass, never a tint)
      expect(sheet.drawerBg, 'the drawer paints the opaque rail sheet (--w-paper-2)').toBe(INK[theme]);

      // dynamic viewport height, not the tall layout viewport
      expect(parseFloat(sheet.drawerH)).toBeLessThanOrEqual(sheet.viewportH + 0.5);

      // rows: square, ≥44px, hairline-separated
      expect(R369_RADII).toContain(sheet.firstRow.radius as (typeof R369_RADII)[number]);
      expect(parseFloat(sheet.firstRow.minH)).toBeGreaterThanOrEqual(44);
      /* r369: drawer rows are radius-scale pills separated by spacing, not hairlines */
      expect(sheet.rowSep).toBe('0px');

      /* r404 §3: the section label's leading pseudo is the amber rhythm tick
         (content '' — a decorative box), NOT a [01] counter. The sheet-era
         mono gutter indexes stay retired; the group labels still render,
         which the groupCount/labelCount pins below keep. */
      expect(sheet.firstIndexContent).toBe('""');

      // every student group present — «المصفوفة التعليمية»'s group included
      expect(sheet.groupCount).toBeGreaterThanOrEqual(6);
      expect(sheet.labelCount).toBe(sheet.groupCount);

      // the scroller contains the whole list: scrollable or shorter…
      expect(sheet.navScrollH).toBeGreaterThanOrEqual(sheet.navClientH);
      // …and after scrolling to the bottom, the LAST group sits fully
      // inside the panel (the «المصفوفة التعليمية» clip is dead)
      expect(
        sheet.lastGroupBottom,
        `last group bottom ${sheet.lastGroupBottom} ≤ drawer bottom ${sheet.drawerBottom}`,
      ).toBeLessThanOrEqual(sheet.drawerBottom + 0.5);

      // brand cell — r404 re-pin to the world shell grammar: the mark
      // is the ONE declared peach medal (color-mix(--w-shape-peach 40%,
      // --w-ink)) riding the amber medal ring — the world's brand
      // material, no stray tint — and the structural hairline moved to
      // the brand ROW's end seam (app-shell.css .sidebar-brand). The
      // invariant survives: ONE declared material, ONE hairline.
      expect(sheet.brandBg, 'the brand mark is the peach medal').toBe(theme === 'light' ? 'color(srgb 0.456471 0.348235 0.392157)' : 'color(srgb 0.962353 0.849412 0.782745)');
      expect(sheet.brandRowBorderBottom, 'the brand row keeps its structural hairline').toBe('1px');

      // close button: 44px square on the hairline
      expect(parseFloat(sheet.close.w)).toBe(44);
      expect(parseFloat(sheet.close.h)).toBe(44);
      expect(R369_RADII).toContain(sheet.close.radius as (typeof R369_RADII)[number]);
      expect(sheet.close.border).toBe('1px');

      // the tour trigger carries its label in the drawer (no orphan icon)
      expect(sheet.tourLabel).toContain('عرض الجولة');

      // the scrim: ink 58% over paper (light) / paper 78% (dark) —
      // r435: the dark veil rides the theme's own --w-paper token
      // (color-mix), so the page dims into the dark ground and the
      // inverted cream panel reads as the one bright sheet. The old
      // R319 near-white veil (246,248,250 @ 92%) washed the dark page
      // to a cool gray beside the warm cream drawer — two conflicting
      // light surfaces (the reported mobile-sidebar theme clash).
      const scrimAlpha = sheet.scrimBg.match(/([\d.]+)\)$/)?.[1];
      expect(scrimAlpha, `scrim ${sheet.scrimBg}`).toBeTruthy();
      if (theme === 'light') {
        expect(sheet.scrimBg).toContain('40, 40, 40');
        expect(parseFloat(scrimAlpha!)).toBeCloseTo(0.58, 2);
      } else {
        /* color-mix resolves --w-paper (#141126 dark) → the srgb form
           color(srgb 0.0784314 0.0666667 0.14902 / 0.78) — the dark
           ground at 78% (chromium prints color-mix in the srgb space). */
        expect(sheet.scrimBg).toContain('color(srgb 0.0784314 0.0666667 0.14902');
        expect(parseFloat(scrimAlpha!)).toBeCloseTo(0.78, 2);
      }

      // start-gutter rhythm — r401 re-pin to the measured world shell
      // grammar: the section headings and the rows keep EXACT parity
      // (the ragged-list invariant), while the brand row deliberately
      // sits one --w-s3 rung (12px) toward the panel edge (it aligns
      // with the topbar inset) and the mark one --w-s2 rung (8px)
      // deeper than the icon column. Same assertion family, world
      // register.
      expect(Math.abs(sheet.gutter.secR - sheet.gutter.rowR)).toBeLessThanOrEqual(1);
      expect(Math.abs(sheet.gutter.boxBrandVsSec), 'brand row = one --w-s3 rung off the list inset').toBeGreaterThanOrEqual(11);
      expect(Math.abs(sheet.gutter.boxBrandVsSec)).toBeLessThanOrEqual(13);
      expect(Math.abs(sheet.gutter.markVsIcon), 'mark = one --w-s2 rung off the icon line').toBeGreaterThanOrEqual(7);
      expect(Math.abs(sheet.gutter.markVsIcon)).toBeLessThanOrEqual(9);

      // r351 A2 (Q1a): the ONE avatar (the topbar user trigger) keeps
      // the square ink cell grammar (mono face, no blue).
      expect(R369_RADII).toContain(sheet.avatar.radius as (typeof R369_RADII)[number]);
      expect(sheet.avatar.bg).not.toContain('59, 130, 246');
      expect(sheet.avatar.font.toLowerCase()).toContain('mono');

      // evidence frame — the rendered mono indexes, hairline rows and
      // the scrim, per theme (proof for the board's re-shot mandate)
      fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
      await page.screenshot({
        path: path.join(EVIDENCE_DIR, `drawer-390-${theme}.png`),
      });

      await context.close();
    });
  });
}

/* ═══════════════════════════════════════════════════════════════
   3. B1b — the bottom dock + the avatar
   ═══════════════════════════════════════════════════════════════ */
for (const theme of THEMES) {
  base.describe(`B1b bottom dock + avatar @390 ${theme}`, () => {
    base(`opaque ink dock, square cells, ink+2px-rule active, square avatar — ${theme}`, async ({ browser }) => {
      const { context, page } = await iphoneSuite(browser, theme);
      await page.goto('/student/dashboard');
      await expect(page.locator('h1.pf-page-title')).toBeVisible({ timeout: 20000 });
      await expect(page.locator('.bottom-nav')).toBeVisible();

      const dock = await page.evaluate(() => {
        const bar = document.querySelector('.bottom-nav')!;
        const bs = getComputedStyle(bar);
        const items = [...bar.querySelectorAll('.bottom-nav-item')];
        const active = bar.querySelector('.bottom-nav-item.active')!;
        const icon = active.querySelector('.bottom-nav-icon')!;
        const label = active.querySelector('.bottom-nav-label')!;
        const inner = document.querySelector('.content-inner')!;
        const avatar = document.querySelector('.topbar-user-trigger .avatar')!;
        return {
          bg: bs.backgroundColor,
          backdrop: bs.backdropFilter,
          borderTop: { w: bs.borderTopWidth, c: bs.borderTopColor },
          itemCount: items.length,
          cellW: items.map((i) => Math.round(i.getBoundingClientRect().width)),
          itemRadius: getComputedStyle(items[0]!).borderRadius,
          // logical border getter: inline-start = the separator edge in
          // BOTH directions (the app is RTL but the assertion stays
          // direction-honest)
          cellSep: getComputedStyle(items[1]!).borderInlineStartWidth,
          barH: bar.getBoundingClientRect().height,
          active: {
            color: getComputedStyle(active).color,
            rule: (() => {
              const s = getComputedStyle(active, '::before');
              return { h: s.height, bg: s.backgroundColor };
            })(),
            iconBg: getComputedStyle(icon).backgroundColor,
            iconColor: getComputedStyle(icon).color,
            iconRadius: getComputedStyle(icon).borderRadius,
            labelColor: getComputedStyle(label).color,
          },
          contentPadBottom: getComputedStyle(inner).paddingBottom,
          avatar: (() => {
            const s = getComputedStyle(avatar);
            return { radius: s.borderRadius, bg: s.backgroundColor, border: s.borderTopWidth, font: s.fontFamily };
          })(),
        };
      });

      // OPAQUE rail — alpha 1 (the translucent glass is dead; the r436 C2
      // rail ground re-keys the r404 §11b ink dock at same specificity)
      const m = dock.bg.match(/rgba?\(([^)]+)\)/)!;
      const parts = m[1]!.split(',').map((x) => parseFloat(x));
      const alpha = parts.length > 3 ? parts[3]! : 1;
      expect(alpha, `dock bg ${dock.bg} must be alpha 1`).toBe(1);
      expect(dock.bg, 'the dock paints the opaque rail (--w-paper-2)').toBe(INK[theme]);
      expect(dock.backdrop).toBe('none');

      // 1px structural top hairline
      expect(dock.borderTop.w).toBe('1px');

      // five equal square cells separated by 1px hairlines
      expect(dock.itemCount).toBe(5);
      const widths = dock.cellW;
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
      expect(R369_RADII).toContain(dock.itemRadius as (typeof R369_RADII)[number]);
      expect(dock.cellSep).toBe('1px');

      // active = ink label + 2px accent TOP rule + filled ink icon.
      // The accent is theme-keyed: the imperial crimson #C82924 on
      // light, the luminous crimson #E54842 on dark (tokens.css
      // --accent — r397 «القرمزي والحبر والورق»).
      expect(dock.active.rule.h).toBe('2px');
      /* r401 re-pin: the world contract re-keys the ONE signal to amber
         (--accent → --w-amber: light #F29A1F / dark #F5A93A) — the
         r397 crimson was the pre-world canon. Same invariant: the
         theme-keyed 2px rule. */
      const ACCENT = theme === 'light' ? 'rgb(242, 154, 31)' : 'rgb(245, 169, 58)'; /* world --w-amber */
      expect(dock.active.rule.bg).toBe(ACCENT);
      /* r401 re-pin: the world tab register paints the ACTIVE cell's
         icon the amber-soft tile (the world's declared active dock
         state — the old "no wash" grammar predates the re-skin). The
         tile stays the declared soft seat, never a random pill: exact
         amber-soft equality per theme. */
      expect(dock.active.iconBg, 'the active icon is the declared amber-soft tile').toBe(theme === 'light' ? 'rgb(253, 232, 196)' : 'rgb(58, 42, 16)');
      expect(R369_RADII).toContain(dock.active.iconRadius as (typeof R369_RADII)[number]);
      const activeRatio = await contrast(page, dock.active.labelColor, dock.bg);
      expect(activeRatio, `active label ${dock.active.labelColor} on ${dock.bg}`).toBeGreaterThanOrEqual(4.5);

      // the dock never overlaps the last content row: the content
      // column reserves dock height + breathing room
      const pad = parseFloat(dock.contentPadBottom);
      expect(pad, `content padding-bottom ${pad} ≥ dock ${dock.barH} + 16`).toBeGreaterThanOrEqual(dock.barH + 16);

      // the avatar: square ink cell — radius 0, hairline, mono face,
      // on-palette ground (the fixture user's blue #3b82f6 must not
      // render: the shell stopped forwarding avatarColor)
      expect(R369_RADII).toContain(dock.avatar.radius as (typeof R369_RADII)[number]);
      expect(dock.avatar.border).toBe('1px');
      expect(dock.avatar.bg).not.toContain('59, 130, 246');
      expect(dock.avatar.font.toLowerCase()).toContain('mono');

      await context.close();
    });
  });
}
