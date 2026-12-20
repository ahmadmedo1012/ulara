/**
 * Landing → register → auth FUNNEL contract (r164b → r369 → r398 → world/2).
 *
 * The BEHAVIOUR is unchanged and still law:
 *   تعرّف → أنشئ حسابك / ابدأ الآن → /auth/register → /auth
 *
 *   · five primary CTAs → /auth/register (header, hero, journey scene,
 *     institutions selector, footer) and five login affordances → /auth
 *     on the same five surfaces (header, hero, institutions fine line,
 *     faq closing line, footer);
 *   · the header's primary is «ابدأ» and it NEVER carries the login
 *     route;
 *   · warm-up warms BOTH auth boundaries;
 *   · the MENU sheet is sections-only navigation — the auth doors stay
 *     in the header, so the 5+5 counts never move;
 *   · 404 way-back: home (primary) + colleges + login.
 *
 * world/2 re-pin (one-line reason): the public landing moved from the
 * andrew.grammar surface to the WORLD surface — the `.andrew-*`
 * selectors moved to the `.w2-*` files (LandingPage + the world band
 * set). Every route assertion, count and copy check is the same one;
 * nothing was deleted or relaxed. The sticky phone CTA is the hero
 * door's mobile echo (same route, marked `.w2-sticky-cta`) and is
 * excluded from the door counts by contract.
 */
import { describe, expect, it, beforeAll } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import WorldLanding from '../../src/components/landing/world/WorldLanding';
import NotFoundPage from '../../src/pages/NotFoundPage';

beforeAll(() => {
  if (typeof window !== 'undefined' && !('ResizeObserver' in window)) {
    class ResizeObserverStub {
      observe(): void { /* no-op */ }
      unobserve(): void { /* no-op */ }
      disconnect(): void { /* no-op */ }
    }
    Object.defineProperty(window, 'ResizeObserver', {
      configurable: true,
      writable: true,
      value: ResizeObserverStub,
    });
  }
});

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p: string) => readFileSync(path.join(root, p), 'utf8');
const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '');

/* The funnel counts are computed over the WHOLE guest surface — the
 * contract is about the page, not the file layout (world/2: the page is
 * LandingPage + the world band set; the composition shell
 * WorldLanding.tsx carries only the sticky phone echo of the hero door
 * and is asserted separately below). */
const SURFACE = [
  'src/pages/LandingPage.tsx',
  'src/components/landing/world/WorldPublicHeader.tsx',
  'src/components/landing/world/WorldPublicFooter.tsx',
  'src/components/landing/world/sections/Hero.tsx',
  'src/components/landing/world/sections/Journey.tsx',
  'src/components/landing/world/sections/Institutions.tsx',
  'src/components/landing/world/sections/Faq.tsx',
] as const;

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

function renderLanding() {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter>
        <WorldLanding />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/* the footer rides a lazy boundary — every band-level DOM assertion
 * waits until the footer (the last band) has mounted */
async function renderLandingFull() {
  const utils = renderLanding();
  await waitFor(() => {
    expect(utils.container.querySelector('.w2-footer')).not.toBeNull();
  });
  return utils;
}

/* the five content-surface doors, the sticky echo excluded */
function registerDoors(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLAnchorElement>('a[href="/auth/register"]')].filter(
    (a) => !a.classList.contains('w2-sticky-cta'),
  );
}
function loginDoors(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLAnchorElement>('a[href="/auth"]')];
}

/* ── source contract ─────────────────────────────────────────────── */

describe('landing funnel — source contract (r164b → world/2)', () => {
  const live = stripComments(SURFACE.map(read).join('\n'));
  const landing = read('src/pages/LandingPage.tsx');
  const shell = stripComments(read('src/components/landing/world/WorldLanding.tsx'));

  it('the FIVE primary CTAs all route to /auth/register (header, hero, journey, institutions, footer)', () => {
    expect((live.match(/ROUTES\.authRegister\b/g) ?? []).length).toBe(5);
  });

  it('login affordances ride the same five surfaces: five doors to /auth', () => {
    expect((live.match(/ROUTES\.auth\b/g) ?? []).length).toBe(5);
  });

  it('a solid tactile button never carries the login route, and a quiet one never carries the register route', () => {
    for (const line of live.split('\n')) {
      if (line.includes('ROUTES.authRegister')) {
        expect(line).not.toContain('w2-btn--quiet');
      }
      if (/ROUTES\.auth\b/.test(line)) {
        /* the login doors are quiet buttons plus the two fine-print
           lines (institutions «سجّل دخولك» and the faq closing line) */
        const ok = line.includes('w2-btn--quiet') || line.includes('سجّل دخولك');
        expect(ok).toBe(true);
      }
    }
  });

  it('the sticky phone CTA is the hero door echo: it routes to register and is excluded from counts', () => {
    expect(shell).toContain('w2-sticky-cta');
    expect(shell).toContain('ROUTES.authRegister');
  });

  it('the MENU sheet is sections-only: the world menu never carries auth routes', () => {
    const header = stripComments(read('src/components/landing/world/WorldPublicHeader.tsx'));
    const menuAt = header.indexOf('id="w2-menu"');
    expect(menuAt).toBeGreaterThanOrEqual(0);
    const menu = header.slice(menuAt, header.indexOf('</div>', header.indexOf('w2-menu-nav', menuAt)));
    expect(menu).not.toContain('ROUTES.auth');
    expect(menu).not.toContain('ROUTES.authRegister');
  });

  it('the footer closes the loop: primary → /auth/register AND a login quiet → /auth', () => {
    const footer = stripComments(read('src/components/landing/world/WorldPublicFooter.tsx'));
    const ctaAt = footer.indexOf('w2-footer-cta');
    expect(ctaAt).toBeGreaterThanOrEqual(0);
    const cta = footer.slice(ctaAt, footer.indexOf('</div>', footer.indexOf('تسجيل الدخول', ctaAt)));
    expect(cta).toContain('أنشئ حسابك');
    expect(cta).toContain('ROUTES.authRegister');
    expect(cta).toContain('تسجيل الدخول');
    expect(cta).toContain('ROUTES.auth');
  });

  it('the ink stage stays deep in dark: the amber seats keep their ground (r420a10)', () => {
    /* --w-ink/--w-paper are theme poles: without the dark re-pin the
       stage flipped cream in dark and the amber eyebrow/idx/claims
       measured 1.73:1 against it. The re-pin rides the stable pair
       (dark bg --w-paper = deep, fg --w-ink = light). */
    const sheet = stripComments(read('src/styles/landing/landing-stage-chapters.css'));
    expect(sheet).toContain(":root[data-theme='dark'] .w2-inkstage");
    expect(sheet).toMatch(
      /:root\[data-theme='dark'\] \.w2-inkstage\s*\{[^}]*background:\s*var\(--w-paper\)/,
    );
    expect(sheet).toMatch(
      /:root\[data-theme='dark'\] \.ink-lede\s*\{[^}]*color:\s*color-mix\(in srgb, var\(--w-ink\) 78%, transparent\)/,
    );
    expect(sheet).toMatch(
      /:root\[data-theme='dark'\] \.ink-line-text\s*\{[^}]*color:\s*color-mix\(in srgb, var\(--w-ink\) 74%, transparent\)/,
    );
  });

  it('r431 slice 8 (#7): the header wordmark is the Arabic product name — never an invented Latin marque', () => {
    /* Inventory #7 cited a `landingLite` BRAND default of 'Wamar' at
       WorldPublicHeader ~:16-20. At d35e011c those lines are
       PUBLIC_SECTIONS, the signature (:26) takes only `progress`, and
       there is no BRAND/`landingLite` seat or API-name prop to default:
       the wordmark is the real Arabic marque (:133-135), mirrored by
       PublicShell/HeaderMenu/WorldPublicFooter. Pin the law so the
       invented fallback can never land: no Latin brand default. */
    const header = stripComments(read('src/components/landing/world/WorldPublicHeader.tsx'));
    expect(header).not.toContain('Wamar');
    expect(header).not.toContain('landingLite');
    expect(header).not.toMatch(/\bbrand\s*=/i);
    expect(header).not.toMatch(/\bBRAND\b/);
    expect(header).toContain('aria-label="أُلارا. الصفحة الرئيسية"');
    expect(header).toContain('أُلارا<i>.</i>');
  });

  it('the idle warm-up warms BOTH auth boundaries (r162 /auth + r164b /auth/register)', () => {
    const warmAt = landing.indexOf('const warm = () => {');
    expect(warmAt).toBeGreaterThanOrEqual(0);
    const warmBody = landing.slice(warmAt, landing.indexOf('};', warmAt));
    expect(warmBody).toContain(`import('./AuthPage')`);
    expect(warmBody).toContain(`import('./RegisterPage')`);
  });
});

/* ── rendered guest DOM ───────────────────────────────────────────── */

describe('retained WorldLanding component — rendered guest DOM', () => {
  it('a guest sees the split immediately: header login → /auth, header «ابدأ» → /auth/register', async () => {
    const { container } = await renderLandingFull();
    const actions = container.querySelector('.w2-header-nav');
    expect(actions).not.toBeNull();
    const login = actions?.querySelector<HTMLAnchorElement>('.w2-btn--quiet.w2-header-login');
    const primary = actions?.querySelector<HTMLAnchorElement>('.w2-btn--primary.w2-header-cta');
    expect(login?.textContent).toContain('تسجيل الدخول');
    expect(login?.getAttribute('href')).toBe('/auth');
    expect(primary?.textContent).toContain('ابدأ');
    expect(primary?.getAttribute('href')).toBe('/auth/register');
  });

  it('r431 slice 8 (#7): the rendered wordmark is «أُلارا.» and never the invented Latin marque', async () => {
    const { container } = await renderLandingFull();
    const wordmark = container.querySelector<HTMLAnchorElement>('.w2-wordmark');
    expect(wordmark).not.toBeNull();
    expect(wordmark?.textContent).toBe('أُلارا.');
    expect(wordmark?.getAttribute('href')).toBe('/');
    expect(wordmark?.getAttribute('aria-label')).toBe('أُلارا. الصفحة الرئيسية');
    expect(container.querySelector('.w2-header')?.textContent).not.toContain('Wamar');
  });

  it('the hero primary carries the start promise: «أنشئ حسابك» → /auth/register, quiet → /auth', async () => {
    const { container } = await renderLandingFull();
    const actions = container.querySelector('.w2-hero-actions');
    expect(actions).not.toBeNull();
    const primary = actions?.querySelector<HTMLAnchorElement>('.w2-btn:not(.w2-btn--quiet)');
    const ghost = actions?.querySelector<HTMLAnchorElement>('.w2-btn--quiet');
    expect(primary?.textContent).toContain('أنشئ حسابك');
    expect(primary?.getAttribute('href')).toBe('/auth/register');
    expect(ghost?.textContent).toContain('تسجيل الدخول');
    expect(ghost?.getAttribute('href')).toBe('/auth');
    expect(actions?.querySelectorAll('.w2-btn:not(.w2-btn--quiet)')).toHaveLength(1);
  });

  it('the journey scene owns its register door: «أنشئ حسابك» → /auth/register', async () => {
    const { container } = await renderLandingFull();
    const actions = container.querySelector('.w2-journey-cta');
    expect(actions).not.toBeNull();
    const primary = actions?.querySelector<HTMLAnchorElement>('.w2-btn');
    expect(primary?.textContent).toContain('أنشئ حسابك');
    expect(primary?.getAttribute('href')).toBe('/auth/register');
    expect(actions?.querySelectorAll('.w2-btn--quiet')).toHaveLength(0);
  });

  it('the institutions selector closes with ONE register CTA and its fine-print login', async () => {
    const { container } = await renderLandingFull();
    const cta = container.querySelector('.w2-inst-cta');
    expect(cta).not.toBeNull();
    const primary = cta?.querySelector<HTMLAnchorElement>('.w2-btn');
    expect(primary?.textContent).toContain('ابدأ مع مؤسستك');
    expect(primary?.getAttribute('href')).toBe('/auth/register');
    const login = cta?.querySelector<HTMLAnchorElement>('a[href="/auth"]');
    expect(login?.textContent).toContain('سجّل دخولك');
  });

  it('the faq band is a real accordion and closes with the login door', async () => {
    const { container } = await renderLandingFull();
    const questions = container.querySelectorAll('.w2-faq-q');
    expect(questions.length).toBeGreaterThanOrEqual(4);
    const first = questions[0] as HTMLButtonElement;
    expect(first.getAttribute('aria-expanded')).toBe('true');

    const more = container.querySelector('.w2-faq-more');
    const login = more?.querySelector<HTMLAnchorElement>('a[href="/auth"]');
    expect(login?.textContent).toContain('سجّل دخولك');
  });

  it('the footer cta pair: ONE primary → /auth/register AND a login quiet → /auth', async () => {
    const { container } = await renderLandingFull();
    const actions = container.querySelector('.w2-footer-cta-actions');
    expect(actions).not.toBeNull();

    const primary = actions?.querySelector<HTMLAnchorElement>('.w2-btn:not(.w2-btn--quiet)');
    expect(primary?.textContent).toContain('أنشئ حسابك');
    expect(primary?.getAttribute('href')).toBe('/auth/register');

    const login = actions?.querySelector<HTMLAnchorElement>('.w2-btn--quiet');
    expect(login?.textContent).toContain('تسجيل الدخول');
    expect(login?.getAttribute('href')).toBe('/auth');

    expect(actions?.querySelectorAll('.w2-btn:not(.w2-btn--quiet)')).toHaveLength(1);
  });

  it('ONE primary per content viewport: hero, journey, institutions and footer each carry a single accent CTA', async () => {
    const { container } = await renderLandingFull();
    expect(registerDoors(container)).toHaveLength(5);
    expect(loginDoors(container)).toHaveLength(5);
  });

  it('the product windows are a real tablist of five real screens', async () => {
    const { container } = await renderLandingFull();
    const tabs = container.querySelectorAll('.w2-window-tab');
    expect(tabs).toHaveLength(5);
    const selected = container.querySelector('.w2-window-tab[aria-selected="true"]');
    expect(selected).not.toBeNull();
    expect(container.querySelector('.w2-window-body')).not.toBeNull();
  });

  it('the MENU is a both-way sheet: five section doors, zero auth doors, and it closes again', async () => {
    const { container } = await renderLandingFull();

    fireEvent.click(screen.getByRole('button', { name: 'القائمة' }));

    const menu = container.querySelector('.w2-menu');
    expect(menu).not.toBeNull();
    expect(menu?.getAttribute('role')).toBe('dialog');
    expect(menu?.querySelectorAll('.w2-menu-nav a')).toHaveLength(5);
    expect(within(menu as HTMLElement).queryByRole('link', { name: /تسجيل الدخول|ابدأ/ })).toBeNull();

    fireEvent.click(within(menu as HTMLElement).getByRole('button', { name: 'إغلاق القائمة' }));
    await waitFor(() => expect(container.querySelector('.w2-menu')).toBeNull());
  });
});

/* ── 404 way-back ─────────────────────────────────────────────────── */

describe('404 way-back (r164b → r188)', () => {
  it('ONE primary (home) + two secondary exits: colleges browse and login', () => {
    const { container } = render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>,
    );

    /* r369 re-key: the 404 rides PublicShell + the warm nav also carries
       the warm button grammar (w369-btn-primary/ghost) — unchanged by
       the world rebuild until the edge-page slice re-pins it. */
    expect(container.querySelectorAll('.p369-t5 .w369-btn-primary')).toHaveLength(1);

    const t5 = container.querySelector('.p369-t5') as HTMLElement;
    const home = within(t5).getByRole('link', { name: /العودة إلى الرئيسية/ });
    const colleges = within(t5).getByRole('link', { name: /تصفح الكليات/ });
    const login = within(t5).getByRole('link', { name: 'تسجيل الدخول' });
    expect(home.getAttribute('href')).toBe('/');
    expect(colleges.getAttribute('href')).toBe('/colleges');
    expect(login.getAttribute('href')).toBe('/auth');
  });
});
