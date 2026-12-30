/**
 * T3-F2 — AppShell skip-link unit tests.
 *
 * AppShell must render the skip link ("تخطَّ إلى المحتوى الرئيسي") as the
 * first focusable element, pointing to the focusable page content after the
 * Topbar within the single <main id="main"> landmark.
 *
 * Heavy layout children (Sidebar / Topbar / BottomNav / onboarding) are
 * stubbed so the test isolates AppShell's own markup.
 *
 * 16-E3 adds the per-route document.title suite (15-g P2-3).
 */
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Link, useLocation } from 'react-router-dom';

// (A ResizeObserver stub used to live here for useLayoutMetrics, which
// wave 7-b deleted — audit 11-e P2-17 flagged both the stub and this
// comment as stale. Nothing in AppShell observes layout anymore.)
// (The hooks/useAuth mock also died in 16-E3: HydrateMe was this file's
// only useMe consumer and it was deleted — 15-f FE-3.)


// r323 B3.6 — the FeedbackWidget rides the shell; its mutation hook
// needs a QueryClient these suites don't mount. Stub the widget out —
// its own behaviour is covered by the feedback suites.
vi.mock('../../src/components/feedback/FeedbackWidget', () => ({
  FeedbackWidget: () => null,
}));

vi.mock('../../src/components/layout/Sidebar', () => ({
  Sidebar: () => <aside data-testid="sidebar" />,
}));
vi.mock('../../src/components/layout/Topbar', () => ({
  Topbar: () => <header data-testid="topbar" />,
}));
vi.mock('../../src/components/layout/BottomNav', () => ({
  BottomNav: () => <nav data-testid="bottomnav" />,
}));
vi.mock('../../src/components/layout/ThemeToggle', () => ({
  useThemeSync: () => undefined,
}));
vi.mock('../../src/components/layout/useScrollRestoration', () => ({
  useScrollRestoration: () => undefined,
}));
vi.mock('../../src/components/onboarding/OnboardingFlow', () => ({
  OnboardingFlow: () => <div data-testid="onboarding" />,
}));
vi.mock('../../src/components/onboarding/MilestoneScene', () => ({
  MilestoneScene: () => null,
}));
vi.mock('../../src/components/motion', () => ({
  PageTransition: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('../../src/hooks/useOnboardingState', () => ({
  useOnboardingState: () => ({
    shouldAutoStart: false,
    isOpen: false,
    isReplay: false,
    currentFrame: 0,
    open: () => undefined,
    skip: () => undefined,
    next: () => undefined,
    prev: () => undefined,
    finish: () => undefined,
  }),
}));
vi.mock('../../src/hooks/useThemeProfileSync', () => ({
  useThemeProfileSync: () => undefined,
}));
vi.mock('../../src/hooks/useRoleAccent', () => ({
  useRoleAccent: () => undefined,
}));

import { AppShell } from '../../src/components/layout/AppShell';

function renderShell(content = 'محتوى الصفحة', initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppShell>
        <div>{content}</div>
      </AppShell>
    </MemoryRouter>,
  );
}

describe('AppShell — skip link', () => {
  it('points the Arabic skip link at the focusable content after the topbar', () => {
    renderShell();
    const skip = screen.getByRole('link', { name: 'تخطَّ إلى المحتوى الرئيسي' });
    expect(skip).toBeInTheDocument();
    expect(skip).toHaveClass('skip-link');

    const main = screen.getByRole('main');
    const target = within(main).getByRole('region', { name: 'المحتوى الرئيسي' });
    expect(target).toHaveClass('content');
    expect(target).toHaveAttribute('tabindex', '0');
    expect(skip).toHaveAttribute('href', '#main-content');
    const href = skip.getAttribute('href')!;
    expect(document.getElementById(href.slice(1))).toBe(target);
    expect(target.previousElementSibling).toBe(screen.getByTestId('topbar'));
  });

  it('marks the main element with id="main"', () => {
    renderShell();
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main');
  });

  it('renders the skip link as the first element inside the shell (before sidebar/main)', () => {
    const { container } = renderShell();
    const shell = container.querySelector('.has-shell')!;
    expect(shell).not.toBeNull();
    const first = shell.firstElementChild!;
    expect(first.tagName).toBe('A');
    expect(first).toHaveClass('skip-link');
    // And the main landmark comes after it.
    const order = Array.from(shell.children).map((el) => el.tagName);
    expect(order.indexOf('A')).toBeLessThan(order.indexOf('MAIN'));
  });

  it('keeps the onboarding flow mounted inside the shell', () => {
    renderShell();
    expect(screen.getByTestId('onboarding')).toBeInTheDocument();
  });
});

describe('AppShell — document.title per route (15-g P2-3)', () => {
  it('mirrors the resolved route title into document.title', () => {
    renderShell('محتوى', '/student/dashboard');
    expect(document.title).toBe('لوحة التحكم · أُلارا');
  });

  it('falls back to the full platform title for unlisted routes (4-A14 P2-1)', () => {
    renderShell(); // MemoryRouter default entry '/' — no PAGE_TITLES match
    // The fallback used to read a doubled brand suffix (the retired
    // university platform, not the product) with a doubled
    // suffix. The product name alone resolves to the base title.
    expect(document.title).toBe('أُلارا · نظام تشغيل المؤسسة التعليمية');
  });

  it('resolves the previously-unmapped teacher/admin routes (4-A14 P2-1)', () => {
    const cases: Array<[string, string]> = [
      ['/teacher/exams', 'بنك الأسئلة والاختبارات · أُلارا'],
      ['/teacher/ai', 'المساعد الذكي · أُلارا'],
      // 5-B5 (A4 P3-2): one name per feature — the teacher library row
      // follows the nav label (the page h1) «المكتبة الإلكترونية».
      ['/teacher/library', 'المكتبة الإلكترونية · أُلارا'],
      ['/teacher/alerts', 'الإشعارات · أُلارا'],
      ['/admin/alerts', 'الإشعارات · أُلارا'],
      ['/student/ar', 'تجارب AR/VR · أُلارا'],
      // nav.ts-canonical labels after the orphan surfacing (A14 P3-2)
      ['/student/gamification', 'مسار الإتقان · أُلارا'],
      ['/student/skills', 'مهاراتي · أُلارا'],
    ];
    for (const [path, expected] of cases) {
      const { unmount } = renderShell('محتوى', path);
      expect(document.title, path).toBe(expected);
      unmount();
    }
  });

  it('resolves the exam-template detail route via DYNAMIC_TITLES (4-A14 P2-1)', () => {
    renderShell('محتوى', '/teacher/exams/tpl_123');
    expect(document.title).toBe('بنك الأسئلة والاختبارات · أُلارا');
  });

  it('restores the static index.html title when the shell unmounts (logout path)', () => {
    const { unmount } = renderShell('محتوى', '/student/dashboard');
    expect(document.title).toBe('لوحة التحكم · أُلارا');
    unmount();
    expect(document.title).toBe('أُلارا · نظام تشغيل المؤسسة التعليمية');
  });
});

describe('AppShell — focus rescue after route change (5-B5, A4 §7)', () => {
  /* The shell owns one rule: if a navigation orphans focus on
     document.body (the mobile drawer's link unmounts on close,
     redirect routes, palette navigations), move it to the topbar page
     title (tabindex=-1 — programmatic only). Focus that survived the
     navigation (desktop sidebar links keep it — verified good in the
     audit) is left exactly where it is. */
  function Probe({ unmountLink }: { unmountLink: boolean }) {
    const loc = useLocation();
    return (
      <>
        {/* stands in for the real Topbar title (stubbed in this suite) */}
        <div className="topbar-title" tabIndex={-1}>{loc.pathname}</div>
        {unmountLink
          ? (loc.pathname === '/a' ? <Link to="/b">إلى ب</Link> : <span>وصلنا</span>)
          : <Link to="/b">إلى ب</Link>}
        <div>محتوى {loc.pathname}</div>
      </>
    );
  }

  function renderProbe(unmountLink: boolean, initialEntry = '/a') {
    return render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppShell>
          <Probe unmountLink={unmountLink} />
        </AppShell>
      </MemoryRouter>,
    );
  }

  it('moves focus to the topbar title when the navigation orphans it', () => {
    renderProbe(true);
    const link = screen.getByRole('link', { name: 'إلى ب' });
    link.focus();
    fireEvent.click(link);
    // The focused link unmounted with the drawer-style navigation —
    // focus fell to <body>, and the shell rescued it onto the title.
    expect(document.activeElement).toHaveClass('topbar-title');
  });

  it('leaves focus alone when it survived the navigation', () => {
    renderProbe(false);
    const link = screen.getByRole('link', { name: 'إلى ب' });
    link.focus();
    fireEvent.click(link);
    // The link is still mounted (desktop sidebar behavior) — focus
    // must stay on it, not be yanked to the title.
    expect(document.activeElement).toBe(link);
  });

  it('does not steal focus on the initial mount (skip link stays the first Tab stop)', () => {
    renderProbe(true);
    expect(document.activeElement).toBe(document.body);
  });
});
