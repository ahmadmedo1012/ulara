/**
 * r397 A-3 — the retention ring physics (engine/hold.ts) and its wiring in
 * HoldSelectionButton.
 *
 * The contract under test: the ring tightens toward the threshold (exact
 * holdMs in real time), an early release SPRINGS back on a damped spring
 * (with overshoot, then settling at exactly 0) and never confirms, and a
 * completed hold fires exactly once. The component wiring is driven by REAL
 * DOM pointer events (dispatchEvent — RTL's fireEvent does not reach the
 * DOM-level handlers) through the same functions the `__expHold` bridge
 * exposes.
 */
import { createElement } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HoldRing } from '../../src/components/landing/experience/engine/hold';
import { CLICKS_TO_CONFIRM, HOLD_MS, HoldSelectionButton } from '../../src/components/landing/experience/chrome/HoldSelectionButton';

describe('HoldRing physics', () => {
  it('climbs to exactly 1 at the holdMs threshold and latches fired once', () => {
    const ring = new HoldRing({ holdMs: 450 });
    ring.press();
    let state = ring.advance(225);
    expect(state.progress).toBeCloseTo(0.5, 5);
    expect(state.fired).toBe(false);
    state = ring.advance(225);
    expect(state.progress).toBe(1);
    expect(state.fired).toBe(true);
    /* the latch stays — a completed hold is never re-fired */
    expect(ring.advance(16).fired).toBe(true);
  });

  it('an early release springs back: overshoot past zero, settles at exactly 0, never fires', () => {
    const ring = new HoldRing({ holdMs: 450 });
    ring.press();
    ring.advance(200);
    expect(ring.snapshot().progress).toBeCloseTo(200 / 450, 5);
    ring.release();

    let min = 1;
    let fired = false;
    for (let i = 0; i < 200; i += 1) {
      const s = ring.advance(16);
      min = Math.min(min, s.progress);
      fired = fired || s.fired;
    }
    expect(fired).toBe(false);
    expect(min).toBeLessThan(0); // the spring overshoots — a real spring, not a snap
    expect(ring.snapshot().progress).toBe(0); // and settles exactly at rest
    expect(ring.isHeld).toBe(false);
  });

  it('resumes from the springed value on a new press and honours isConfirmed', () => {
    const ring = new HoldRing({ holdMs: 450 });
    ring.press();
    ring.advance(100);
    ring.release();
    ring.advance(32);
    const resumed = ring.snapshot().progress;
    ring.press();
    const after = ring.advance(100).progress;
    expect(after).toBeGreaterThan(resumed); // climbs from where the spring sat

    let confirmed = true;
    const blocked = new HoldRing({ holdMs: 450, isConfirmed: () => confirmed });
    blocked.press();
    const s = blocked.advance(1000);
    expect(s.progress).toBe(0);
    expect(s.fired).toBe(false);
  });
});

/* ── component wiring (real DOM pointer events) ────────────────────── */

interface HoldBridge {
  press: () => void;
  release: () => void;
  step: (dtMs: number) => void;
}

function bridgeOf(el: HTMLElement): HoldBridge {
  return (el as unknown as { __expHold: HoldBridge }).__expHold;
}

function pointer(el: Element, type: 'pointerdown' | 'pointerup'): void {
  el.dispatchEvent(new window.MouseEvent(type, { bubbles: true, cancelable: true }));
}

function mountHold(onConfirm = vi.fn()) {
  render(createElement(HoldSelectionButton, { label: 'حفظ', onConfirm }));
  return { button: screen.getByRole('button'), onConfirm };
}

describe('HoldSelectionButton hold gesture', () => {
  it('a real pointerdown starts the hold and a full hold confirms exactly once', () => {
    const { button, onConfirm } = mountHold();
    act(() => {
      pointer(button, 'pointerdown');
      bridgeOf(button).step(HOLD_MS / 2);
    });
    expect(onConfirm).not.toHaveBeenCalled();
    expect(button.getAttribute('data-hold-state')).toBe('holding');
    /* the ring tightens as the hold fills (mid-hold radius) */
    const activeRing = button.querySelectorAll('circle')[1]!;
    expect(Number(activeRing.getAttribute('r'))).toBeLessThan(52);
    act(() => { bridgeOf(button).step(HOLD_MS / 2 + 40); });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('data-hold-progress')).toBe('0.000');
  });

  it('an early pointerup springs the ring back and never confirms', () => {
    const { button, onConfirm } = mountHold();
    act(() => {
      pointer(button, 'pointerdown');
      bridgeOf(button).step(400);
    });
    const filling = Number(button.getAttribute('data-hold-progress'));
    expect(filling).toBeGreaterThan(0); // real-time climb: 400/1400 of the ring
    expect(filling).toBeLessThan(0.5);
    act(() => { pointer(button, 'pointerup'); });
    expect(button.getAttribute('data-hold-state')).toBe('spring');
    /* the spring settles through explicit ticks — deterministic here */
    for (let i = 0; i < 60; i += 1) act(() => { bridgeOf(button).step(16); });
    expect(Number(button.getAttribute('data-hold-progress'))).toBe(0);
    expect(button.getAttribute('data-hold-state')).toBe('idle');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('the three-clicks path and the caller-owned click are unchanged', () => {
    const { button, onConfirm } = mountHold();
    for (let i = 0; i < CLICKS_TO_CONFIRM; i += 1) fireEvent.click(button);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
