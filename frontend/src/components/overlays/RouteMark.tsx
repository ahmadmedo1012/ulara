/**
 * RouteMark: the live brand mark on client-side page transitions.
 *
 * A short, non-blocking veil: on every pathname change after the first load the
 * mark plays its beat (the U draws, the star pops) over a translucent paper
 * scrim, holds long enough to be seen, then fades. It never takes pointer
 * events and costs one SVG plus an opacity transition. Not shown under
 * reduced motion, nor under the hermetic e2e opt-out (sessionStorage
 * `ulara-intro-skip`), nor while the boot Splash still owns the screen.
 *
 * It belongs to the public pages only: a signed-in session never plays it,
 * so moving around the app (dashboards, courses, settings) stays instant.
 */
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

import { Logo } from '../../brand/Logo';
import { getSnapshot, isPersistedAuthenticated } from '../../lib/loaderOrchestrator';

const ROUTE_MARK_VISIBLE_MS = 900;
const FADE_MS = 240;

export function routeMarkAllowed(): boolean {
  if (isPersistedAuthenticated()) return false;
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if (sessionStorage.getItem('ulara-intro-skip') === '1') return false;
  } catch {
    /* keep the mark */
  }
  return true;
}

export function RouteMark() {
  const { pathname } = useLocation();
  const last = useRef(pathname);
  const [phase, setPhase] = useState<'off' | 'on' | 'out'>('off');
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (last.current === pathname) return undefined;
    last.current = pathname;
    if (!routeMarkAllowed() || getSnapshot().fullscreen === 'splash') return undefined;
    setRun((n) => n + 1);
    setPhase('on');
    const t1 = window.setTimeout(() => setPhase('out'), ROUTE_MARK_VISIBLE_MS);
    const t2 = window.setTimeout(() => setPhase('off'), ROUTE_MARK_VISIBLE_MS + FADE_MS);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [pathname]);

  if (phase === 'off') return null;
  return (
    <div className="mdk-route-mark" data-phase={phase} aria-hidden="true">
      <Logo key={run} variant="mark" size={72} tone="auto" animated />
    </div>
  );
}
