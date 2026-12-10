/**
 * Plan §5 DOM funnel — the five named surfaces, proven on the rendered DOM.
 *
 * r398 wave 4 retired the r369 composition from the PUBLIC route (`/`
 * now mounts the andrew.grammar surface — its funnel contract lives in
 * tests/unit/landing-funnel.test.tsx), so these pins ride the band
 * components DIRECTLY instead of the page. The components stay on disk
 * (the r369 cleanup batch owns their deletion); the plan's copy, counts
 * and links assertions below are the same ones — nothing was deleted or
 * relaxed.
 *
 * The plan names ProductsUI, TasteUI, CollectionUI, RetailUI and FooterUI
 * and gives each one copy, counts and links. FooterUI is the r369
 * Footer, which already carries the #5 pair; its channels row is the
 * plan's app/contact doors on Perlin plates.
 */
import { describe, expect, it, beforeAll } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { CollectionUI, ProductsUI, RetailUI, TasteUI } from '../../src/components/landing/sections';
import { Footer } from '../../src/components/landing/r369';
import { CHAPTERS, t2SceneForAct } from '../../src/components/landing/experience/chapters';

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

const YEAR = new Date().getFullYear();

function renderUI(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

/* the journey in the plan's own order — the order pin's subject since
 * the page no longer composes these bands itself */
function renderJourney() {
  return renderUI(
    <main>
      <ProductsUI />
      <TasteUI />
      <CollectionUI />
      <RetailUI />
      <Footer year={YEAR} />
    </main>,
  );
}

describe('plan §5 DOM funnel — the five named surfaces', () => {
  it('renders ProductsUI: the three plan problems → three plan solutions', () => {
    const { container } = renderUI(<ProductsUI />);
    const section = container.querySelector<HTMLElement>('[data-surface="ProductsUI"]');
    expect(section).not.toBeNull();
    expect(section?.querySelector('#products-title')?.textContent).toContain('ثلاث مشكلات');
    expect(section?.querySelectorAll('.w369-prod')).toHaveLength(3);

    const text = section?.textContent ?? '';
    expect(text).toContain('التشتت للمحاضرات والمواعيد');
    expect(text).toContain('مساحة الطالب الذكية');
    expect(text).toContain('جبال الورق والتصحيح');
    expect(text).toContain('استوديو الأستاذ وبنك الأسئلة');
    expect(text).toContain('تقارير متفرقة دون ربط');
    /* r405 voice pass: «لحظية» retired (no instant-promises) → «المباشرة» */
    expect(text).toContain('لوحة الجودة والعمادة المباشرة');

    const tracks = [...(section?.querySelectorAll('.w369-prod') ?? [])].map((n) =>
      n.getAttribute('data-track'),
    );
    expect(tracks).toEqual(['student', 'teacher', 'quality / dean']);
  });

  it('renders TasteUI: the crimson strip, the plan title, and all 20 live stations', () => {
    const { container } = renderUI(<TasteUI />);
    const section = container.querySelector<HTMLElement>('[data-surface="TasteUI"]');
    expect(section).not.toBeNull();
    expect(section?.querySelector('#taste-title')?.textContent).toBe('منصّة تعليمية تقنية مستقلّة');

    const stations = section?.querySelectorAll('.w369-taste-station') ?? [];
    expect(stations).toHaveLength(20);
    expect([...stations].map((n) => n.textContent?.replace(/^\d+/, ''))).toEqual([
      'القراءة', 'التلخيص', 'المراجعة', 'التدريب', 'التقويم الذاتي',
      'التطبيق', 'التحليل', 'المقارنة', 'الاستدلال', 'البرهان',
      'التركيب', 'النقد', 'البحث', 'التوثيق', 'العرض',
      'الإشراف', 'التدريس', 'المساهمة', 'الاعتماد', 'التخرّج',
    ]);

    /* the browser is interactive, not a picture of one */
    fireEvent.click(stations[11] as HTMLElement);
    expect((stations[11] as HTMLElement).getAttribute('aria-pressed')).toBe('true');
    expect(section?.querySelector('.w369-taste-read')?.textContent).toContain('النقد');

    const cta = section?.querySelector<HTMLAnchorElement>('.w369-taste-cta');
    expect(cta?.textContent).toBe('سجّل الآن');
    expect(cta?.getAttribute('href')).toBe('/auth/register');
  });

  it('renders CollectionUI: four tracks with their literal colours and demo doors', () => {
    const { container } = renderUI(<CollectionUI />);
    const section = container.querySelector<HTMLElement>('[data-surface="CollectionUI"]');
    expect(section).not.toBeNull();
    expect(section?.id).toBe('roles');

    const cards = section?.querySelectorAll<HTMLElement>('.w369-track') ?? [];
    expect(cards).toHaveLength(4);
    expect([...cards].map((c) => c.getAttribute('data-track'))).toEqual([
      'student', 'teacher', 'quality', 'admin',
    ]);
    expect([...cards].map((c) => c.getAttribute('data-tone'))).toEqual([
      'sky', 'mint', 'yellow', 'sand',
    ]);

    for (const card of cards) {
      const demo = card.querySelector<HTMLAnchorElement>('.w369-track-demo');
      expect(demo?.textContent).toBe('مساحة عمل أُلارا التجريبية');
      const role = card.getAttribute('data-track');
      expect(demo?.getAttribute('href')).toBe(`/auth?role=${role}`);
      expect(card.querySelector('.w369-track-code')?.textContent).toBe(`/auth?role=${role}`);
    }

    const login = section?.querySelector<HTMLAnchorElement>('a[href="/auth"]');
    expect(login).not.toBeNull();
  });

  it('renders RetailUI: the «القدرات» directory and the canonical route list', () => {
    const { container } = renderUI(<RetailUI />);
    const section = container.querySelector<HTMLElement>('[data-surface="RetailUI"]');
    expect(section).not.toBeNull();
    expect(section?.querySelector('#retail-title')?.textContent).toBe('القدرات');

    const hrefs = [...(section?.querySelectorAll<HTMLAnchorElement>('.w369-retail-link') ?? [])].map(
      (a) => a.getAttribute('href'),
    );
    expect(hrefs).toEqual([
      '/capabilities', '/colleges', '/exams', '/legal/privacy', '/legal/terms', '/legal/accessibility',
    ]);
    expect(section?.querySelector<HTMLAnchorElement>('a[href="#faq"]')).not.toBeNull();
    expect(section?.querySelector<HTMLAnchorElement>('a[href="/auth/register"]')).not.toBeNull();
  });

  it('renders FooterUI: the dark footer, its #5 pair, and the Perlin channel plates', () => {
    const { container } = renderUI(<Footer year={YEAR} />);
    const footer = container.querySelector<HTMLElement>('[data-surface="FooterUI"]');
    expect(footer?.tagName).toBe('FOOTER');
    expect(footer?.querySelector('.w369-footer-cta a[href="/auth/register"]')?.textContent)
      .toBe('أنشئ حسابك');
    expect(footer?.querySelector('.w369-footer-cta a[href="/auth"]')?.textContent)
      .toBe('تسجيل الدخول');

    const tiles = footer?.querySelectorAll('.w369-footer-tile') ?? [];
    expect(tiles).toHaveLength(3);
    expect([...tiles].map((t) => t.querySelector('span')?.textContent)).toEqual([
      'التطبيق', 'اتصل بنا', 'الأسئلة الشائعة',
    ]);
    expect(footer?.querySelectorAll('.w369-footer-tile .exp-perlin')).toHaveLength(3);
  });

  it('lands in the plan order and keeps one DOM per surface (no duplicate band)', () => {
    const { container } = renderJourney();
    const order = ['ProductsUI', 'TasteUI', 'CollectionUI', 'RetailUI', 'FooterUI'].map((name) =>
      container.querySelector(`[data-surface="${name}"]`),
    );
    expect(order.every(Boolean)).toBe(true);
    for (let i = 1; i < order.length; i += 1) {
      const previous = order[i - 1] as Element;
      const current = order[i] as Element;
      expect(previous.compareDocumentPosition(current) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }

    for (const name of ['ProductsUI', 'TasteUI', 'CollectionUI', 'RetailUI', 'FooterUI']) {
      expect(container.querySelectorAll(`[data-surface="${name}"]`)).toHaveLength(1);
    }
    expect(container.querySelectorAll('#levels')).toHaveLength(1);
    expect(container.querySelectorAll('#roles')).toHaveLength(1);
    expect(container.querySelectorAll('#capabilities')).toHaveLength(1);
    /* the retired duplicate bands are genuinely gone, not hidden */
    expect(container.querySelector('.w369-levels')).toBeNull();
    expect(container.querySelector('.w369-role')).toBeNull();
  });
});

describe('the twenty-four chapters and the T2 path', () => {
  it('has exactly 24 chapters, each with a unique index and a T2 WebGL2 renderer', () => {
    expect(CHAPTERS).toHaveLength(24);
    expect(new Set(CHAPTERS.map((c) => c.index)).size).toBe(24);
    expect(CHAPTERS.map((c) => c.index)).toEqual([...Array(24).keys()]);
    for (const chapter of CHAPTERS) {
      expect(['engraved', 'dye']).toContain(t2SceneForAct(chapter.act));
    }
    /* every act 0–2 chapter rides the engraved scene, 3–5 the dye continuation */
    expect(CHAPTERS.filter((c) => t2SceneForAct(c.act) === 'engraved').map((c) => c.index))
      .toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(CHAPTERS.filter((c) => t2SceneForAct(c.act) === 'dye').map((c) => c.index))
      .toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
  });
});
