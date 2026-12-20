/**
 * Splash — R323 §A2 (task 1-b) — the boot splash, the orchestrator's
 * FIRST-PAINT layer.
 *
 * Renders while the orchestrator's seat reports `splash` (which is the
 * singleton's initial state: boot + splash) and renders NOTHING
 * otherwise — wiring is one mount next to the app root. It is the
 * replacement surface for the legacy HydrationSplash in the foreman's
 * integration pass (that file is NOT touched here).
 *
 * Contract:
 *  · Petrol drafting ground carries through from the static boot plate.
 *  · ONE mark, with the existing live U-fill and star beat. Under reduced
 *    motion the mark is static. The Logo owns its root data-logo attribute.
 *  · The root carries data-fullscreen-layer="splash".
 *  · Exit: when the phase reports ready (or a skip gesture arrives)
 *    the layer fades ≤250 ms (var(--t-fast), killed by the global
 *    reduced-motion belt) then calls splashExited() so the orchestrator
 *    frees the seat (and grants any queued sheet loader). Under reduced
 *    motion the exit timeout is 0 — the splash leaves instantly.
 */
import { useEffect, useRef, useState } from 'react';

import { Logo } from '../../brand/Logo';
import { loaderOrchestrator, useLoaderState } from '../../lib/loaderOrchestrator';

/** ≤250 ms exit contract; --t-fast resolves 200 ms from tokens.css. */
const EXIT_FALLBACK_MS = 240;

/** The loading mark's beat (the U fills, the star pops) lands at ~0.94 s of
 *  its 2 s loop under the splash's scoped compression (r390 B1-3): the
 *  splash never leaves before it, so it is never a flash-and-gone — and
 *  the blocking entrance stays inside the ≤3 s first-screen budget
 *  (measured: 2.25 s → ~1.3 s). Reduced motion and the hermetic e2e
 *  opt-out skip it. */
const SPLASH_MIN_VISIBLE_MS = 1050;

function minVisibleMs(reduced: boolean): number {
  if (reduced) return 0;
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('ulara-intro-skip') === '1') return 0;
  } catch {
    /* privacy mode: keep the beat */
  }
  return SPLASH_MIN_VISIBLE_MS;
}

export function Splash() {
  const snap = useLoaderState();
  const [exiting, setExiting] = useState(false);
  const exitedRef = useRef(false);
  const mountedAtRef = useRef(0);
  if (mountedAtRef.current === 0) mountedAtRef.current = Date.now();

  const active = snap.fullscreen === 'splash';
  const shouldExit = active && (snap.phase === 'ready' || snap.skipRequested);

  useEffect(() => {
    if (!shouldExit || exitedRef.current) return undefined;
    const wait = Math.max(0, minVisibleMs(snap.reducedMotion) - (Date.now() - mountedAtRef.current));
    const ms = snap.reducedMotion ? 0 : EXIT_FALLBACK_MS;
    let timer = 0;
    const begin = window.setTimeout(() => {
      setExiting(true);
      timer = window.setTimeout(() => {
        if (exitedRef.current) return; // StrictMode / re-run guard
        exitedRef.current = true;
        loaderOrchestrator.splashExited();
      }, ms);
    }, wait);
    return () => { window.clearTimeout(begin); window.clearTimeout(timer); };
  }, [shouldExit, snap.reducedMotion]);

  /* The layer renders NOTHING when its seat is not held — so two
     full-screen layers can never coexist by construction. */
  if (!active) {
    /* r447 W7: keep a zero-impact seat in the DOM after exit so the
       removal itself cannot register as a layout shift (CLS). */
    return <div className="mdk-splash" data-fullscreen-layer="splash" aria-hidden="true" style={{ opacity: 0, pointerEvents: 'none' }} />;
  }

  return (
    <div
      className="mdk-splash"
      data-fullscreen-layer="splash"
      data-exiting={exiting ? 'true' : 'false'}
      role="status"
      aria-label="جارٍ تهيئة أُلارا"
    >
      <div className="mdk-splash-frame">
        <Logo
          variant="mark"
          size={96}
          tone="auto"
          live={!snap.reducedMotion}
          className="mdk-splash-logo"
        />
        <div className="mdk-splash-caption" aria-hidden="true">تهيئة مساحة أُلارا</div>
        <span className="mdk-splash-register" aria-hidden="true" />
      </div>
    </div>
  );
}
