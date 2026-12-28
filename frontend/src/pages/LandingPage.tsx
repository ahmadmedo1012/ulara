/**
 * LandingPage — the public surface owner (r164b → r398 → world/2).
 *
 * r453: `/` mounts the Terminal surface. What this
 * page still owns (unchanged contracts):
 * · the guest gate — authenticated visitors are redirected to their
 *   role's dashboard, never shown the landing;
 * · the warm-up — BOTH auth boundaries (pinned by
 *   tests/unit/landing-funnel.test.tsx);
 * · the theme sync (light/dark/system);
 * · hash deep links land on their section once the lazy bands mount.
 */
import { Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { useThemeSync } from '../components/layout/ThemeToggle';
import { useAuthStore } from '../stores/auth.store';
import TerminalLanding from '../components/landing/terminal/TerminalLanding';
import { fragmentId, usePublicFragmentHistory } from '../hooks/usePublicFragmentHistory';

export default function LandingPage() {
  useThemeSync();

  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  const redirectHome =
    isHydrated && user
      ? user.role === 'TEACHER' ? '/teacher/dashboard'
      : user.role === 'ADMIN' ? '/admin/dashboard'
          : user.role === 'QUALITY' ? '/quality/dashboard'
            : user.role === 'OWNER' ? '/owner/dashboard'
              : '/student/dashboard'
      : null;

  /* r162 → r164b (kept): warm BOTH auth boundaries while the visitor
   * reads the hero — on intent (pointer/focus on a /auth link) plus a
   * late idle fallback, so the door is instant without spending the
   * first scroll's budget. */
  useEffect(() => {
    if (redirectHome || !import.meta.env.PROD) return undefined;
    let warmed = false;
    let lastScrollAt = 0;
    const onScrollSeen = () => { lastScrollAt = performance.now(); };
    const idleRun = (fn: () => void) => {
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(fn, { timeout: 2000 });
      else window.setTimeout(fn, 0);
    };
    /* r387 P: the two chunk evaluations (~100ms at 4x CPU, measured as
     * the one long task of a landing scroll run, fn "warm") now run in
     * separate idle tasks and never while the page is being scrolled. */
    const warm = () => {
      if (warmed) return;
      if (performance.now() - lastScrollAt < 600) {
        idle = window.setTimeout(warm, 600);
        return;
      }
      warmed = true;
      idleRun(() => {
        void import('./AuthPage').catch(() => undefined);
        idleRun(() => { void import('./RegisterPage').catch(() => undefined); });
      });
    };
    const onIntent = (e: Event) => {
      const t = e.target as Element | null;
      if (t?.closest?.('a[href*="/auth"]')) {
        lastScrollAt = 0;
        warm();
      }
    };
    document.addEventListener('pointerdown', onIntent, { passive: true });
    document.addEventListener('focusin', onIntent);
    window.addEventListener('scroll', onScrollSeen, { passive: true });
    let idle = window.setTimeout(warm, 15000);
    return () => {
      document.removeEventListener('pointerdown', onIntent);
      document.removeEventListener('focusin', onIntent);
      window.removeEventListener('scroll', onScrollSeen);
      window.clearTimeout(idle);
    };
  }, [redirectHome]);

  /* hash deep links: the browser's own jump runs before the lazy bands
   * exist, so land on the target once it mounts — a bounded retry, and
   * once more when the fonts settle the layout. */
  useEffect(() => {
    const initialUrl = window.location.href;
    if (redirectHome || !window.location.hash) return undefined;
    let raf = 0;
    let tries = 0;
    const id = fragmentId(window.location.hash);
    if (!id) return undefined;
    let active = true;
    const land = () => {
      if (!active || window.location.href !== initialUrl) return;
      const el = id ? document.getElementById(id) : null;
      if (el) {
        el.scrollIntoView({ block: 'start' });
      } else if (tries < 600) {
        tries += 1;
        raf = requestAnimationFrame(land);
      }
    };
    raf = requestAnimationFrame(land);
    void document.fonts?.ready.then(() => land());
    return () => {
      active = false;
      cancelAnimationFrame(raf);
    };
  }, [redirectHome]);

  usePublicFragmentHistory(!redirectHome, '.terminal-home');

  if (redirectHome) return <Navigate to={redirectHome} replace />;

  return <TerminalLanding />;
}
