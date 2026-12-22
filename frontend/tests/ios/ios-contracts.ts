/**
 * ios-contracts.ts — the shared, ENGINE-AGNOSTIC iOS verification
 * contracts for the r319-c2-g3 iPhone suite (§C6 / §H-3).
 *
 * Everything here runs identically on BOTH engines:
 *
 *   • `webkit-iphone`   — real WebKit, iPhone 13 device context
 *                         (GitHub CI: job `ios-webkit`)
 *   • `chromium-iphone` — Chromium with the SAME iPhone 13 device
 *                         context (local truth in the dev sandbox)
 *
 * Engine notes baked into the helpers:
 *
 *   - Contexts are built by hand (`browser.newContext` + the iPhone 13
 *     device descriptor) — never via the project's automatic context —
 *     so the two engines share ONE code path. The hermetic substrate is
 *     engine-agnostic by construction: the mock transport rides
 *     `context.route` (page-level interception) and the auth/theme state
 *     rides `context.addInitScript` (localStorage seeding before any app
 *     script). There is no CDP in the shared path.
 *   - The ONE engine branch: Chromium's device descriptors do NOT
 *     emulate the (hover: none)/(pointer: coarse) media features the
 *     B1 wash guard keys on, so the Chromium context gets them via a
 *     CDP `Emulation.setEmulatedMedia` call. WebKit derives them from
 *     the touch device itself (real iPhone-class behavior) — CDP does
 *     not exist there and is not needed.
 *   - Contract reads are computed styles, bounding boxes, CSSOM rule
 *     text (document.styleSheets — Vite serves styles same-origin, so
 *     `cssRules` is readable on both engines) and in-page WCAG
 *     luminance math. No visual pinning: cross-engine font hinting
 *     makes pixel pins lie; geometry + contract assertions do not.
 *
 * Consumers: tests/e2e/r319-ios-contracts.ios.e2e.ts (the only spec —
 * matched by the two `*-iphone` Playwright projects). Not collected by
 * vitest (no *.test|spec suffix) and not a Playwright spec itself.
 */
import { devices, expect } from '@playwright/test';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

import { FIXED_NOW_ISO, STUDENT_USER } from '../e2e/fixtures/api-fixtures';
import { installMockApi, seedSession } from '../e2e/fixtures/mock-transport';

/** The only Playwright projects allowed to run the iOS suite. */
export const IPHONE_PROJECTS: ReadonlySet<string> = new Set(['webkit-iphone', 'chromium-iphone']);

/** The owner's exact ghost row («مقرّراتي الدراسية») from the B1 screenshot. */
export const GHOST_ROW_TEXT = 'مقرّراتي الدراسية';

/** Resolve each declared material on a separate element. The drawer and
 * dock no longer share a background token; test both without using either
 * surface's paint as its own expectation. */
export async function opaqueShellGround(page: Page, token: '--terminal-petrol' | '--terminal-panel'): Promise<string> {
  const ground = await page.evaluate((expectedToken) => {
    const probe = document.createElement('span');
    probe.hidden = true;
    probe.style.backgroundColor = `var(${expectedToken})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, token);
  expect(ground, `${token} must resolve to an opaque surface`).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
  return ground;
}

/** Runtime artifacts (gitignored) — plain screenshots, never pinned. */
export const IOS_SHOTS_DIR = path.resolve(
  process.cwd(),
  'tests',
  'e2e',
  '__screenshots__',
  'r319-ios',
);
/** Committed evidence (the board's "owner screenshots, re-shot" mandate). */
export const IOS_EVIDENCE_DIR = path.resolve(
  process.cwd(),
  '..',
  'audits',
  'evidence',
  'r319',
  'ios',
);

const BASE_URL = process.env.ULARA_E2E_BASE_URL ?? 'http://localhost:5173';

/* ─── the iPhone context ─────────────────────────────────────────── */

export interface IphoneSuite {
  context: BrowserContext;
  page: Page;
}

/**
 * A fresh iPhone-13 context per test (own storage), seeded STUDENT with
 * the requested persisted theme, hermetic mock transport installed, wall
 * clock frozen — the same substrate tests/e2e/fixtures/e2e.ts builds,
 * re-assembled at the context level because the device descriptor
 * (isMobile/hasTouch) must travel with the context on BOTH engines.
 */
export async function createIphoneContext(
  browser: Browser,
  theme: 'light' | 'dark',
): Promise<IphoneSuite> {
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    baseURL: BASE_URL,
    locale: 'ar-LY',
    timezoneId: 'UTC',
  });
  // Skip the entrance loader + stub the core count up — the shared
  // fixture's init script, same reasons (deterministic task-focused
  // boot; CI hosts can be 2-core).
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem('ulara-intro-skip', '1');
      try {
        Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', {
          configurable: true,
          get: () => 8,
        });
      } catch {
        /* non-configurable engine — the env guard degrades to the host's truth */
      }
    } catch {
      /* storage denied — the page stands complete anyway */
    }
  });
  await seedSession(context, STUDENT_USER, { theme });
  await installMockApi(context, { sessionUser: STUDENT_USER });
  const page = await context.newPage();
  await page.clock.setFixedTime(FIXED_NOW_ISO);

  // THE engine branch (the only one): Chromium device descriptors do
  // not emulate hover/pointer media, and the B1 wash guard keys on
  // (hover: hover) and (pointer: fine). The owner's device matches
  // (hover: none)/(pointer: coarse). WebKit reports those natively for
  // a touch device — no CDP exists there.
  if (browser.browserType().name() === 'chromium') {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'hover', value: 'none' },
        { name: 'pointer', value: 'coarse' },
      ],
    });
  }
  return { context, page };
}

export async function openStudentDashboard(page: Page): Promise<void> {
  await page.goto('/student/dashboard');
  await expect(page.locator('h1.pf-page-title')).toBeVisible({ timeout: 20_000 });
}

export async function openDrawer(page: Page): Promise<void> {
  await page.click('.topbar-mobile-toggle');
  await expect(page.locator('nav.sidebar.open')).toBeVisible();
  // the slide-in spring settles before geometry reads
  await page.waitForTimeout(600);
}

export async function closeDrawer(page: Page): Promise<void> {
  await page.tap('.sidebar-mobile-close');
  await expect(page.locator('nav.sidebar.open')).toBeHidden();
  // the slide-out spring settles before geometry reads
  await page.waitForTimeout(600);
}

/* ─── in-page WCAG contrast math (computed values) ───────────────── */

/** WCAG 2.x contrast ratio of two css color strings, computed in-page. */
export async function contrastRatio(page: Page, fg: string, bg: string): Promise<number> {
  return page.evaluate(
    (pair) => {
      const parse = (s: string) => {
        const m = /(rgba?)\(([^)]+)\)/.exec(s);
        if (m) {
          const p = m[2]!.split(',').map((x) => parseFloat(x));
          return { r: p[0]!, g: p[1]!, b: p[2]! };
        }
        /* css Color 4 serialisation WebKit uses for translucent tokens:
           color(srgb r g b / a), 0..1 channels. Composite over the
           drawer sheet (the nav's own opaque paint) so the ratio is real. */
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

export interface IosRowContract {
  text: string;
  on: boolean;
  fg: string;
  bg: string;
  ratio: number;
}

/** Every drawer row's label, effective ground and contrast ratio in one read. */
export async function drawerRowContracts(page: Page): Promise<IosRowContract[]> {
  return page.evaluate(() => {
    const parse = (s: string) => {
      const m = /(rgba?)\(([^)]+)\)/.exec(s);
        if (m) {
          const p = m[2]!.split(',').map((x) => parseFloat(x));
          return { r: p[0]!, g: p[1]!, b: p[2]! };
        }
        /* css Color 4 serialisation WebKit uses for translucent tokens:
           color(srgb r g b / a), 0..1 channels. Composite over the
           drawer sheet (the nav's own opaque paint) so the ratio is real. */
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
    const ratio = (fg: string, bg: string) => {
      const f = parse(fg);
      const b = parse(bg);
      if (!f || !b) return -1;
      const l1 = lum(f);
      const l2 = lum(b);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };
    const drawerBg = getComputedStyle(document.querySelector('nav.sidebar')!).backgroundColor;
    /* R412 pill-aware ground: the ACTIVE row rides the travelling amber
     * .sb-pill (a sibling absolute element, opacity 1) as its painted
     * ground — the row's own paint stays transparent (r404 §4). Resolve
     * the pill once; each active row checks whether it actually covers. */
    const pillEl = document.querySelector('.sb-pill');
    const pillCs = pillEl ? getComputedStyle(pillEl) : null;
    const pillRect = pillEl ? pillEl.getBoundingClientRect() : null;
    return [...document.querySelectorAll('.sidebar .nav-item')].map((el) => {
      const cs = getComputedStyle(el);
      const label = el.querySelector('.nav-label');
      const fg = getComputedStyle((label ?? el) as Element).color;
      const own = cs.backgroundColor;
      const painted = own !== 'rgba(0, 0, 0, 0)';
      /* Effective ground: the row's own paint, else the amber pill behind
       * an ACTIVE row, else the retired fill-wipe slab (.nav-fill), else
       * the ink drawer sheet. (Without the pill leg the active row reads
       * ink-on-ink ≈1:1 while the user sees ink-on-amber — a probe gap.) */
      let bg = own;
      if (!painted) {
        const active = el.classList.contains('on') || el.getAttribute('aria-current') === 'page';
        if (active && pillEl && pillCs && pillRect) {
          const rr = el.getBoundingClientRect();
          const covers = !(
            pillRect.right <= rr.left ||
            pillRect.left >= rr.right ||
            pillRect.bottom <= rr.top ||
            pillRect.top >= rr.bottom
          );
          if (covers && parseFloat(pillCs.opacity) >= 0.5) bg = pillCs.backgroundColor;
        }
        if (bg === 'rgba(0, 0, 0, 0)') {
          const fill = el.querySelector('.nav-fill');
          const fillBg = fill ? getComputedStyle(fill).backgroundColor : '';
          if (fill && fillBg !== 'rgba(0, 0, 0, 0)' && getComputedStyle(fill).display !== 'none') {
            // Only when the wipe has actually landed (scaleX ≥ 0.5 — the
            // 200ms transition may be mid-flight on a just-activated route;
            // scaleX(0) is the at-rest invisible rail). A display:none seat
            // (r404's retired fill, r438's removed element) computes
            // transform 'none' — never read it as a landed paint.
            const t = getComputedStyle(fill).transform;
            const m = /matrix\(([\d.eE+-]+),/.exec(t);
            const sx = m ? Math.abs(parseFloat(m[1]!)) : t === 'none' ? 1 : 0;
            if (sx >= 0.5) bg = fillBg;
          }
        }
      }
      if (bg === 'rgba(0, 0, 0, 0)') bg = drawerBg;
      return {
        text: (label?.textContent ?? '').trim(),
        on: el.classList.contains('on'),
        fg,
        bg,
        ratio: ratio(fg, bg),
      };
    });
  });
}

/** One row's paint pair (own background + the landed R325 fill-wipe +
 * label color + the drawer ground). `fill` is the ink slab's color when
 * the wipe has landed (scaleX ≥ 0.5) and null otherwise — the caller
 * picks the effective ground: own paint, else fill, else drawer sheet. */
export async function navRowPair(
  page: Page,
  text: string,
): Promise<{ bg: string; fill: string | null; pill: string | null; fg: string; drawerBg: string }> {
  return page.evaluate(
    (needle) => {
      const el = [...document.querySelectorAll('.sidebar .nav-item')].find((n) =>
        n.textContent?.includes(needle),
      )!;
      const label = el.querySelector('.nav-label')!;
      let fill: string | null = null;
      const fillEl = el.querySelector('.nav-fill');
      if (fillEl && getComputedStyle(fillEl).display !== 'none') {
        const fb = getComputedStyle(fillEl).backgroundColor;
        const t = getComputedStyle(fillEl).transform;
        const m = /matrix\(([\d.eE+-]+),/.exec(t);
        const sx = m ? Math.abs(parseFloat(m[1]!)) : t === 'none' ? 1 : 0;
        if (fb !== 'rgba(0, 0, 0, 0)' && sx >= 0.5) fill = fb;
      }
      /* R412 pill-aware ground: the ACTIVE row rides the travelling amber
       * .sb-pill (a sibling absolute element, opacity 1) as its painted
       * ground — the row's own paint stays transparent by design (r404 §4).
       * Read the pill only when THIS row is the active one and the pill
       * actually covers it (settled, not mid-flight). */
      let pill: string | null = null;
      const active = el.classList.contains('on') || el.getAttribute('aria-current') === 'page';
      if (active) {
        const pillEl = document.querySelector('.sb-pill');
        if (pillEl) {
          const pcs = getComputedStyle(pillEl);
          const pr = pillEl.getBoundingClientRect();
          const rr = el.getBoundingClientRect();
          const covers = !(
            pr.right <= rr.left || pr.left >= rr.right || pr.bottom <= rr.top || pr.top >= rr.bottom
          );
          if (covers && parseFloat(pcs.opacity) >= 0.5) pill = pcs.backgroundColor;
        }
      }
      return {
        bg: getComputedStyle(el).backgroundColor,
        fill,
        pill,
        fg: getComputedStyle(label).color,
        drawerBg: getComputedStyle(document.querySelector('nav.sidebar')!).backgroundColor,
      };
    },
    text,
  );
}

/** The label's effective ground: the row's own paint, else the amber
 * traveling pill behind an ACTIVE row (R412), else a landed fill-wipe
 * slab (visible only), else the shell ground sheet (r436 C2: --w-paper-2). */
export function effectiveGround(pair: {
  bg: string;
  fill: string | null;
  pill?: string | null;
  drawerBg: string;
}): string {
  if (pair.bg !== 'rgba(0, 0, 0, 0)') return pair.bg;
  return pair.pill ?? pair.fill ?? pair.drawerBg;
}

/** The engine's own hover/pointer media truth (annotated per test). */
export async function touchMedia(page: Page): Promise<{ hoverNone: boolean; coarse: boolean }> {
  return page.evaluate(() => ({
    hoverNone: matchMedia('(hover: none)').matches,
    coarse: matchMedia('(pointer: coarse)').matches,
  }));
}

/* ─── shell geometry ─────────────────────────────────────────────── */

/** Real phone scroller seat and last-row clearance, sampled at scroll end. */
export async function mobileContentMetrics(page: Page) {
  return page.locator('.content').evaluate(content => {
    const inner = content.querySelector('.content-inner')!;
    const tail = inner.querySelector('.dash-ai .dash-ai-row[href="/student/ai"]')!;
    content.scrollTop = content.scrollHeight;
    const safeAreaProbe = document.createElement('div');
    safeAreaProbe.style.cssText = 'position:fixed;visibility:hidden;padding-bottom:env(safe-area-inset-bottom,0px)';
    document.body.append(safeAreaProbe);
    const safeArea = parseFloat(getComputedStyle(safeAreaProbe).paddingBottom);
    safeAreaProbe.remove();
    return {
      bottom: content.getBoundingClientRect().bottom,
      viewport: window.innerHeight,
      topbar: content.closest('main')!.querySelector('.topbar')!.getBoundingClientRect().bottom,
      lastActionTop: tail.getBoundingClientRect().top,
      lastActionBottom: tail.getBoundingClientRect().bottom,
      margin: parseFloat(getComputedStyle(content).marginBlockEnd),
      pad: parseFloat(getComputedStyle(inner).paddingBlockEnd),
      safeArea,
    };
  });
}

export interface DrawerScrollerContracts {
  overflowY: string;
  overscroll: string;
  scrollH: number;
  clientH: number;
  groupCount: number;
  lastLabel: string;
  lastLabelBottom: number;
  scrollerBottom: number;
  lastLabelInside: boolean;
}

/**
 * The drawer list's reachability contract: the scroller must be a real
 * scroller (overflow auto, overscroll contained) that contains every
 * group, and the LAST group label must sit fully inside it after
 * scrollIntoView (the «المصفوفة التعليمية» clip is dead).
 */
export async function drawerScrollerContracts(page: Page): Promise<DrawerScrollerContracts> {
  return page.evaluate(() => {
    const nav = document.querySelector('.sidebar-nav')!;
    const cs = getComputedStyle(nav);
    const groups = document.querySelectorAll('.sidebar .nav-group');
    const labels = document.querySelectorAll('.sidebar .nav-section-label');
    const last = labels[labels.length - 1]!;
    last.scrollIntoView({ block: 'end' });
    const nr = nav.getBoundingClientRect();
    const lr = last.getBoundingClientRect();
    return {
      overflowY: cs.overflowY,
      overscroll: cs.getPropertyValue('overscroll-behavior'),
      scrollH: nav.scrollHeight,
      clientH: nav.clientHeight,
      groupCount: groups.length,
      lastLabel: (last.textContent ?? '').trim(),
      lastLabelBottom: lr.bottom,
      scrollerBottom: nr.bottom,
      lastLabelInside: lr.bottom <= nr.bottom + 0.5 && lr.top >= nr.top - 0.5,
    };
  });
}

/* ─── stylesheet (CSSOM) scans — engine-agnostic contract reads ──── */

export interface IosDecl {
  p: string;
  v: string;
}

export interface IosCssRule {
  selector: string;
  media: string;
  /** The rule's full specified cssText — the search substrate that
   *  ALWAYS carries shorthands verbatim (CSSOM item iteration hides
   *  var()/env()-pending shorthands and empties their longhands on
   *  Chromium; cssText keeps `padding: … env(safe-area-inset-bottom)`
   *  intact on every engine). */
  text: string;
  decls: IosDecl[];
}

export interface IosCssScan {
  sheetCount: number;
  ruleCount: number;
  drawerRules: IosCssRule[];
  contentRules: IosCssRule[];
  tapHighlightRuleCount: number;
}

/**
 * Walks document.styleSheets (recursing through @media / @layer /
 * @supports / @container grouping rules) and returns every style rule
 * whose selector carries the standalone `.sidebar` / `.content-inner`
 * class tokens, plus a count of rules that set
 * `-webkit-tap-highlight-color`. Specified values are read via CSSOM —
 * `env()` stays literal there (it only resolves at computed-value time),
 * which is exactly why the safe-area contract reads the RULE, not the
 * computed padding (emulation resolves env() to 0).
 */
export async function scanIosCss(page: Page): Promise<IosCssScan> {
  return page.evaluate(
    (classes) => {
      const drawerRules: { selector: string; media: string; text: string; decls: { p: string; v: string }[] }[] =
        [];
      const contentRules: { selector: string; media: string; text: string; decls: { p: string; v: string }[] }[] = [];
      const out = {
        sheetCount: 0,
        ruleCount: 0,
        drawerRules,
        contentRules,
        tapHighlightRuleCount: 0,
      };
      // `.sidebar` must be a standalone class token — `.sidebar-nav`
      // and `.sidebar-brand` must NOT match (hyphen lookahead).
      const selHasClass = (selector: string, cls: string) =>
        selector
          .split(',')
          .some((part) => part.trim().match(new RegExp(cls.replace('.', '\\.') + '(?![\\w-])')));
      const collect = (ruleList: CSSRuleList | null, media: string): void => {
        if (!ruleList) return;
        for (let i = 0; i < ruleList.length; i++) {
          const r = ruleList.item(i) as unknown as {
            selectorText?: string;
            style?: CSSStyleDeclaration;
            cssRules?: CSSRuleList | null;
            conditionText?: string;
          } | null;
          if (!r) continue;
          if (typeof r.selectorText === 'string' && r.style) {
            out.ruleCount += 1;
            const decls: { p: string; v: string }[] = [];
            const style = r.style;
            for (let j = 0; j < style.length; j++) {
              const p = style.item(j);
              if (p) decls.push({ p, v: style.getPropertyValue(p) });
            }
            if (decls.some((d) => d.p === '-webkit-tap-highlight-color')) {
              out.tapHighlightRuleCount += 1;
            }
            if (selHasClass(r.selectorText, classes.drawer)) {
              out.drawerRules.push({ selector: r.selectorText, media, text: r.style.cssText, decls });
            }
            if (selHasClass(r.selectorText, classes.content)) {
              out.contentRules.push({ selector: r.selectorText, media, text: r.style.cssText, decls });
            }
          }
          // grouping rules (@media, @layer, @supports, @container — and
          // nested style rules where an engine keeps them)
          if (r.cssRules) {
            collect(r.cssRules, media + ' ' + (r.conditionText ?? ''));
          }
        }
      };
      for (let s = 0; s < document.styleSheets.length; s++) {
        const sheet = document.styleSheets.item(s)!;
        out.sheetCount += 1;
        try {
          collect(sheet.cssRules, '');
        } catch {
          /* foreign-origin sheet — cssRules unreadable; skipped on both engines */
        }
      }
      return out;
    },
    { drawer: '.sidebar', content: '.content-inner' },
  );
}

/** Unit tokens attached to numbers in a css value ('100dvh' → 'dvh'). */
export function unitTokens(value: string): string[] {
  return [...value.matchAll(/[-\d.]+([a-z%]+)/gi)].map((m) => m[1]!.toLowerCase());
}

/* ─── the Safari zoom-on-focus guard (inputs ≥ 16px) ─────────────── */

export interface IosFieldContract {
  tag: string;
  placeholder: string;
  fontSizePx: number;
  visible: boolean;
}

/** Every form field on the page with its computed font size. */
export async function fieldContracts(page: Page): Promise<IosFieldContract[]> {
  return page.evaluate(() => {
    return [...document.querySelectorAll('input, select, textarea')].map((el) => {
      const cs = getComputedStyle(el);
      const input = el as HTMLInputElement;
      return {
        tag: el.tagName.toLowerCase(),
        placeholder: typeof input.placeholder === 'string' ? input.placeholder : '',
        fontSizePx: parseFloat(cs.fontSize) || 0,
        visible: el.getClientRects().length > 0,
      };
    });
  });
}

/** Saves a viewport screenshot to BOTH artifact roots (shots + evidence). */
export async function shootIos(page: Page, name: string): Promise<void> {
  fs.mkdirSync(IOS_SHOTS_DIR, { recursive: true });
  const shot = path.join(IOS_SHOTS_DIR, name);
  await page.screenshot({ path: shot, fullPage: false });
  fs.mkdirSync(IOS_EVIDENCE_DIR, { recursive: true });
  fs.copyFileSync(shot, path.join(IOS_EVIDENCE_DIR, name));
}
