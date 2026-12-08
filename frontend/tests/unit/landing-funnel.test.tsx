/**
 * Landing → register → auth FUNNEL contract (r164b → r369 → r398).
 *
 * The BEHAVIOUR is unchanged and still law:
 *   تعرّف → أنشئ حسابك / ابدأ الآن → /auth/register → /auth
 *
 *   · five primary CTAs → /auth/register (header, hero, steps scene,
 *     tiers selector, footer) and five login affordances → /auth on the
 *     same five surfaces (header, hero, tiers fine line, faq closing
 *     line, footer);
 *   · the header's primary is «ابدأ» and it NEVER carries the login
 *     route;
 *   · warm-up warms BOTH auth boundaries;
 *   · the MENU sheet is sections-only navigation — the auth doors stay
 *     in the header, so the 5+5 counts never move;
 *   · 404 way-back: home (primary) + colleges + login.
 *
 * r398 re-pin (one-line reason): the public landing moved to the
 * andrew.grammar surface — the `.w369-*` selectors this file used to
 * query are retired from `/`, so the SELECTORS and the SOURCE SURFACE
 * moved to the `.andrew-*` files (LandingPage + the andrew band set).
 * Every route assertion, count and copy check is the same one; nothing
 * was deleted or relaxed.
 */
import { describe, expect, it, beforeAll } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import LandingPage from '../../src/pages/LandingPage';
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
 * contract is about the page, not the file layout (r398: the page is
 * LandingPage + the andrew band set). */
const SURFACE = [
  'src/pages/LandingPage.tsx',
  'src/components/landing/andrew/AndrewLanding.tsx',
  'src/components/landing/andrew/StepsBand.tsx',
  'src/components/landing/andrew/TiersBand.tsx',
  'src/components/landing/andrew/FaqBand.tsx',
  'src/components/landing/andrew/Footer.tsx',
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
        <LandingPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/* the wave-3 bands ride lazy boundaries — every band-level DOM
 * assertion waits until the footer (the last band) has mounted */
async function renderLandingFull() {
  const utils = renderLanding();
  await waitFor(() => {
    expect(utils.container.querySelector('.andrew-footer')).not.toBeNull();
  });
  return utils;
}

/* ── source contract ─────────────────────────────────────────────── */

describe('landing funnel — source contract (r164b → r398)', () => {
  const live = stripComments(SURFACE.map(read).join('\n'));
  const landing = read('src/pages/LandingPage.tsx');
  const bands = SURFACE.slice(1).map(read).join('\n');

  it('the FIVE primary CTAs all route to /auth/register (header, hero, steps, tiers, footer)', () => {
    expect((live.match(/ROUTES\.authRegister\b/g) ?? []).length).toBe(5);
  });

  it('login affordances ride the same five surfaces: five doors to /auth', () => {
    expect((live.match(/ROUTES\.auth\b/g) ?? []).length).toBe(5);
  });

  it('a solid pill never carries the login route, and a ghost never carries the register route', () => {
    for (const line of live.split('\n')) {
      if (line.includes('ROUTES.authRegister')) {
        expect(line).not.toContain('andrew-pill--ghost');
      }
      if (/ROUTES\.auth\b/.test(line)) {
        /* the login doors are the ghosts plus the two fine-print lines
           (tiers «لديك حساب؟» and the faq closing line) */
        const ok =
          line.includes('andrew-pill--ghost') ||
          line.includes('سجّل دخولك');
        expect(ok).toBe(true);
      }
    }
  });

  it('the MENU sheet is sections-only: the andrew menu never carries auth routes', () => {
    const shell = stripComments(read('src/components/landing/andrew/AndrewLanding.tsx'));
    const menuAt = shell.indexOf('id="andrew-menu"');
    expect(menuAt).toBeGreaterThanOrEqual(0);
    const menu = shell.slice(menuAt, shell.indexOf('</div>', shell.indexOf('andrew-menu-nav', menuAt)));
    expect(menu).not.toContain('ROUTES.auth');
    expect(menu).not.toContain('ROUTES.authRegister');
  });

  it('the footer closes the loop: primary → /auth/register AND a login ghost → /auth', () => {
    const footer = stripComments(read('src/components/landing/andrew/Footer.tsx'));
    const ctaAt = footer.indexOf('andrew-footer-cta');
    expect(ctaAt).toBeGreaterThanOrEqual(0);
    const cta = footer.slice(ctaAt, footer.indexOf('</div>', footer.indexOf('تسجيل الدخول', ctaAt)));
    expect(cta).toContain('أنشئ حسابك');
    expect(cta).toContain('ROUTES.authRegister');
    expect(cta).toContain('تسجيل الدخول');
    expect(cta).toContain('ROUTES.auth');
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

describe('landing funnel — rendered guest DOM (r164b → r398)', () => {
  it('a guest sees the split immediately: header login → /auth, header «ابدأ» → /auth/register', async () => {
    const { container } = await renderLandingFull();
    const actions = container.querySelector('.andrew-header-nav');
    expect(actions).not.toBeNull();
    const login = actions?.querySelector<HTMLAnchorElement>('.andrew-pill--ghost');
    const primary = actions?.querySelector<HTMLAnchorElement>('.andrew-pill:not(.andrew-pill--ghost)');
    expect(login?.textContent).toContain('تسجيل الدخول');
    expect(login?.getAttribute('href')).toBe('/auth');
    expect(primary?.textContent).toContain('ابدأ');
    expect(primary?.getAttribute('href')).toBe('/auth/register');
  });

  it('the hero primary carries the start promise: «ابدأ الآن» → /auth/register, ghost → /auth', async () => {
    const { container } = await renderLandingFull();
    const actions = container.querySelector('.andrew-hero-actions');
    expect(actions).not.toBeNull();
    const primary = actions?.querySelector<HTMLAnchorElement>('.andrew-pill:not(.andrew-pill--ghost)');
    const ghost = actions?.querySelector<HTMLAnchorElement>('.andrew-pill--ghost');
    expect(primary?.textContent).toContain('ابدأ الآن');
    expect(primary?.getAttribute('href')).toBe('/auth/register');
    expect(ghost?.textContent).toContain('تسجيل الدخول');
    expect(ghost?.getAttribute('href')).toBe('/auth');
    expect(actions?.querySelectorAll('.andrew-pill:not(.andrew-pill--ghost)')).toHaveLength(1);
  });

  it('the steps scene owns its register door: «ابدأ الآن» → /auth/register', async () => {
    const { container } = await renderLandingFull();
    const actions = container.querySelector('.andrew-steps-actions');
    expect(actions).not.toBeNull();
    const primary = actions?.querySelector<HTMLAnchorElement>('.andrew-pill');
    expect(primary?.textContent).toContain('ابدأ الآن');
    expect(primary?.getAttribute('href')).toBe('/auth/register');
    expect(actions?.querySelectorAll('.andrew-pill--ghost')).toHaveLength(0);
  });

  it('the tiers selector closes with ONE register CTA and its fine-print login', async () => {
    const { container } = await renderLandingFull();
    const cta = container.querySelector('.andrew-tiers-cta');
    expect(cta).not.toBeNull();
    const primary = cta?.querySelector<HTMLAnchorElement>('.andrew-pill');
    expect(primary?.textContent).toContain('ابدأ بهذه الباقة');
    expect(primary?.getAttribute('href')).toBe('/auth/register');
    const login = cta?.querySelector<HTMLAnchorElement>('a[href="/auth"]');
    expect(login?.textContent).toContain('سجّل دخولك');

    /* the selector itself: one radio group, three tiers, exactly one checked */
    const group = container.querySelector('[role="radiogroup"]');
    expect(group).not.toBeNull();
    expect(group?.querySelectorAll('[role="radio"]')).toHaveLength(3);
    expect(group?.querySelectorAll('[role="radio"][aria-checked="true"]')).toHaveLength(1);
  });

  it('the faq band is a real tablist and closes with the login door', async () => {
    const { container } = await renderLandingFull();
    const tabs = container.querySelectorAll('[role="tab"]');
    expect(tabs).toHaveLength(3);
    const selected = container.querySelector('[role="tab"][aria-selected="true"]');
    expect(selected).not.toBeNull();
    expect(container.querySelector('[role="tabpanel"]')).not.toBeNull();

    const more = container.querySelector('.andrew-faq-more');
    const login = more?.querySelector<HTMLAnchorElement>('a[href="/auth"]');
    expect(login?.textContent).toContain('سجّل دخولك');
  });

  it('the footer cta pair: ONE primary → /auth/register AND a login ghost → /auth', async () => {
    const { container } = await renderLandingFull();
    const actions = container.querySelector('.andrew-footer-cta');
    expect(actions).not.toBeNull();

    const primary = actions?.querySelector<HTMLAnchorElement>('.andrew-pill:not(.andrew-pill--ghost)');
    expect(primary?.textContent).toContain('أنشئ حسابك');
    expect(primary?.getAttribute('href')).toBe('/auth/register');

    const login = actions?.querySelector<HTMLAnchorElement>('.andrew-pill--ghost');
    expect(login?.textContent).toContain('تسجيل الدخول');
    expect(login?.getAttribute('href')).toBe('/auth');

    expect(actions?.querySelectorAll('.andrew-pill:not(.andrew-pill--ghost)')).toHaveLength(1);
  });

  it('ONE primary per content viewport: hero, tiers and footer each carry a single accent CTA', async () => {
    const { container } = await renderLandingFull();
    expect(container.querySelectorAll('.andrew-hero-actions .andrew-pill:not(.andrew-pill--ghost)')).toHaveLength(1);
    expect(container.querySelectorAll('.andrew-tiers-cta .andrew-pill:not(.andrew-pill--ghost)')).toHaveLength(1);
    expect(container.querySelectorAll('.andrew-footer-cta .andrew-pill:not(.andrew-pill--ghost)')).toHaveLength(1);
  });

  it('the MENU is a both-way sheet: five section doors, zero auth doors, and it closes again', async () => {
    const { container } = await renderLandingFull();

    fireEvent.click(screen.getByRole('button', { name: 'القائمة' }));

    const menu = container.querySelector('.andrew-menu');
    expect(menu).not.toBeNull();
    expect(menu?.getAttribute('role')).toBe('dialog');
    expect(menu?.querySelectorAll('.andrew-menu-nav a')).toHaveLength(5);
    expect(within(menu as HTMLElement).queryByRole('link', { name: /تسجيل الدخول|ابدأ/ })).toBeNull();

    fireEvent.click(within(menu as HTMLElement).getByRole('button', { name: 'إغلاق القائمة' }));
    await waitFor(() => expect(container.querySelector('.andrew-menu')).toBeNull());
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
       r398: the 404 is not part of the `/` surface. */
    expect(container.querySelectorAll('.p369-t5 .w369-btn-primary')).toHaveLength(1);

    const t5 = container.querySelector('.p369-t5') as HTMLElement;
    const home = within(t5).getByRole('link', { name: /العودة إلى الرئيسية/ });
    const colleges = within(t5).getByRole('link', { name: /تصفح الكليات التجريبية/ });
    const login = within(t5).getByRole('link', { name: 'تسجيل الدخول' });
    expect(home.getAttribute('href')).toBe('/');
    expect(colleges.getAttribute('href')).toBe('/colleges');
    expect(login.getAttribute('href')).toBe('/auth');
  });
});
