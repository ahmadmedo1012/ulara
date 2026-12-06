/**
 * HoldSelectionButton — the selection seal (Phase 3, §5) with real
 * retention-ring physics (r397 A-3).
 *
 * One circle, one promise: hold for HOLD_MS, or press Space/Enter, or click
 * three times. The engraved ring TIGHTENS as the hold fills, the scene's ink
 * pulls with the same progress value, and an early release SPRINGS back on a
 * damped spring instead of snapping (engine/hold.ts). The click path stays a
 * plain click so pointer and keyboard readers never need the timer.
 *
 * Test bridge: React Testing Library's `fireEvent.pointerDown` does NOT
 * dispatch real DOM pointer events (it types synthetic React events), so the
 * hold gesture is driven in tests through `__expHold` — the same press /
 * release / step functions the DOM handlers call. A thin contract test
 * dispatches real `pointerdown` DOM events to prove the wiring.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HoldRing } from '../engine/hold';

export const HOLD_MS = 1400;
export const CLICKS_TO_CONFIRM = 3;

export interface HoldSelectionButtonProps {
  label: string;
  onConfirm: () => void;
  onClickStep?: () => void;
  disabled?: boolean;
  className?: string;
  /** retention threshold (the selection seal keeps HOLD_MS) */
  holdMs?: number;
}

export function HoldSelectionButton({ label, onConfirm, onClickStep, disabled, className, holdMs = HOLD_MS }: HoldSelectionButtonProps) {
  const [progress, setProgress] = useState(0);
  const [held, setHeld] = useState(false);
  const [clicks, setClicks] = useState(0);
  const confirmed = useRef(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const rafRef = useRef(0);
  const lastTs = useRef(0);

  const ring = useMemo(
    () => new HoldRing({ holdMs, isConfirmed: () => confirmed.current }),
    [holdMs],
  );

  const fire = useCallback(() => {
    if (confirmed.current) return;
    confirmed.current = true;
    ring.reset();
    setProgress(0);
    buttonRef.current?.style.setProperty('--exp-hold-p', '0');
    onConfirm();
    window.setTimeout(() => { confirmed.current = false; }, 250);
  }, [onConfirm, ring]);

  const step = useCallback((dtMs: number) => {
    const { progress: p, fired } = ring.advance(dtMs);
    const visibleProgress = Math.min(1, Math.max(0, p));
    setProgress(visibleProgress);
    buttonRef.current?.style.setProperty('--exp-hold-p', String(visibleProgress));
    if (fired) fire();
  }, [fire, ring]);

  const press = useCallback(() => {
    if (disabled || confirmed.current) return;
    ring.press();
    setHeld(true);
    const tick = (ts: number) => {
      const dt = lastTs.current === 0 ? 16 : ts - lastTs.current;
      lastTs.current = ts;
      step(dt);
      if (ring.snapshot().progress > 0 || ring.isHeld) rafRef.current = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(rafRef.current);
    lastTs.current = 0;
    rafRef.current = requestAnimationFrame(tick);
  }, [disabled, ring, step]);

  const release = useCallback(() => {
    ring.release();
    setHeld(false);
    /* one spring-back animation continues until the ring settles at 0 */
    const tick = (ts: number) => {
      const dt = lastTs.current === 0 ? 16 : ts - lastTs.current;
      lastTs.current = ts;
      step(dt);
      if (!ring.isSettled) rafRef.current = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(rafRef.current);
    lastTs.current = 0;
    rafRef.current = requestAnimationFrame(tick);
  }, [ring, step]);

  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current);
    buttonRef.current?.style.removeProperty('--exp-hold-p');
  }, []);

  /* the deterministic test bridge (same functions the DOM handlers call) */
  useEffect(() => {
    const el = buttonRef.current as (HTMLButtonElement & { __expHold?: unknown }) | null;
    if (!el) return;
    el.__expHold = { press, release, step };
    return () => { delete el.__expHold; };
  }, [press, release, step]);

  const visualProgress = 1 - (1 - progress) ** 3;
  const ringRadius = 52 - 5 * visualProgress;
  const circumference = 2 * Math.PI * ringRadius;

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`exp-hold-btn exp-selection-seal${className ? ` ${className}` : ''}`}
      disabled={disabled}
      data-hold-progress={progress.toFixed(3)}
      data-hold-state={progress > 0 ? (held ? 'holding' : 'spring') : 'idle'}
      onPointerDown={press}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onClick={() => {
        onClickStep?.();
        const next = clicks + 1;
        setClicks(next);
        // three clicks confirm the seal unless the caller owns each click
        if (next >= CLICKS_TO_CONFIRM) {
          setClicks(0);
          if (!onClickStep) fire();
        }
      }}
      aria-label={`${label} — اضغط مطوّلًا ${holdMs / 1000} ثانية أو ثلاث نقرات`}
    >
      <svg className="exp-hold-ring" viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
        {/* Ease the visible seal while keeping the hold threshold in real time. */}
        <circle cx="60" cy="60" r={ringRadius} fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
        <circle
          cx="60"
          cy="60"
          r={ringRadius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={3 + 2 * visualProgress}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - visualProgress)}
          strokeLinecap="round"
          transform="rotate(-90 60 60)"
        />
      </svg>
      <span className="exp-hold-label">{label}</span>
    </button>
  );
}
