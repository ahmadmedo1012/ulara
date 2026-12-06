/**
 * HoldSelectionButton — the selection seal (Phase 3, §5).
 *
 * One circle, one promise: hold for 1400ms, or press Space/Enter, or click
 * three times. The crimson ring drains as the hold completes. The click path
 * stays a plain click so pointer and keyboard readers never need the timer.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export const HOLD_MS = 1400;
export const CLICKS_TO_CONFIRM = 3;

export interface HoldSelectionButtonProps {
  label: string;
  onConfirm: () => void;
  onClickStep?: () => void;
  disabled?: boolean;
  className?: string;
}

export function HoldSelectionButton({ label, onConfirm, onClickStep, disabled, className }: HoldSelectionButtonProps) {
  const [progress, setProgress] = useState(0);
  const [clicks, setClicks] = useState(0);
  const timer = useRef<number | null>(null);
  const confirmed = useRef(false);

  const stop = useCallback(() => {
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
    setProgress(0);
  }, []);

  const fire = useCallback(() => {
    if (confirmed.current) return;
    confirmed.current = true;
    stop();
    onConfirm();
    window.setTimeout(() => { confirmed.current = false; }, 250);
  }, [onConfirm, stop]);

  const start = useCallback(() => {
    if (disabled || timer.current !== null) return;
    const t0 = performance.now();
    timer.current = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / HOLD_MS);
      setProgress(p);
      if (p >= 1) fire();
    }, 16);
  }, [disabled, fire]);

  useEffect(() => () => {
    if (timer.current !== null) window.clearInterval(timer.current);
  }, []);

  return (
    <button
      type="button"
      className={`exp-hold-btn exp-selection-seal${className ? ` ${className}` : ''}`}
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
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
      aria-label={`${label} — اضغط مطوّلًا ${HOLD_MS / 1000} ثانية أو ثلاث نقرات`}
    >
      <svg className="exp-hold-ring" viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
        <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="3"
          strokeDasharray={326.7}
          strokeDashoffset={326.7 * (1 - progress)}
          transform="rotate(-90 60 60)"
        />
      </svg>
      <span className="exp-hold-label">{label}</span>
    </button>
  );
}
