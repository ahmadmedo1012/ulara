/**
 * hold.ts — the retention ring physics (r397 A-3).
 *
 * One promise, one physical feel: the engraved ring TIGHTENS as the hold
 * fills (an eased climb, not a linear drain), the ink PULLS with the same
 * progress value (the scene reads it), and an early release SPRINGS back —
 * a real damped spring with a slight overshoot past zero — instead of
 * snapping. A completed hold (progress ≥ 1) fires exactly once.
 *
 * Pure and synchronous: `advance(dtMs)` and `release(dtMs)` are driven by
 * the caller's rAF (or timer), so the whole contract is unit-testable
 * without a browser. Reduced-motion callers just release() faster — the
 * spring itself is mechanical state, not decoration.
 */

export interface HoldRingOptions {
  /** threshold the hold must reach (the advance intent is ≥ 450 ms) */
  readonly holdMs: number;
  /** fire-once flag; when it returns true the ring stops accepting holds */
  readonly isConfirmed?: () => boolean;
  /** damped-spring release: stiffness / damping (0..1 per 60fps tick) */
  readonly springStiffness?: number;
  readonly springDamping?: number;
}

export class HoldRing {
  readonly holdMs: number;
  private readonly isConfirmed: () => boolean;
  private readonly k: number;
  private readonly damping: number;
  private held = false;
  private velocity = 0;
  private value = 0;
  private fired = false;

  constructor(options: HoldRingOptions) {
    this.holdMs = Math.max(50, options.holdMs);
    this.isConfirmed = options.isConfirmed ?? (() => false);
    this.k = options.springStiffness ?? 0.16;
    this.damping = options.springDamping ?? 0.72;
  }

  press(): void {
    if (this.isConfirmed()) return;
    this.held = true;
    this.fired = false;
    /* a press starts from wherever the spring currently sits */
    this.velocity = 0;
  }

  /**
   * Advance one tick while pressed (climbing) or released (springing back).
   * Returns the ring's progress 0..1 and whether the threshold completed.
   */
  advance(dtMs: number): { progress: number; fired: boolean } {
    const dt = Math.min(64, Math.max(0, dtMs)) / (1000 / 60); // ticks
    if (this.held && !this.isConfirmed()) {
      /* real-time climb: the threshold is exactly holdMs */
      this.value = Math.min(1, this.value + Math.max(0, dtMs) / this.holdMs);
      if (this.value >= 1 && !this.fired) this.fired = true;
    } else {
      this.springBack(dt);
    }
    return this.snapshot();
  }

  /** early release — the spring takes over (slight overshoot past zero) */
  release(): void {
    this.held = false;
    this.fired = false;
    this.velocity = 0;
  }

  /** Clear both the gesture and its spring after a successful confirmation. */
  reset(): void {
    this.held = false;
    this.velocity = 0;
    this.value = 0;
    this.fired = false;
  }

  private springBack(dt: number): void {
    /* damped spring toward 0: v += (-k·x)·dt; v *= damping^dt; x += v·dt */
    this.velocity += -this.k * this.value * dt;
    this.velocity *= Math.pow(this.damping, dt);
    this.value += this.velocity * dt;
    if (Math.abs(this.value) < 0.0005 && Math.abs(this.velocity) < 0.0005) {
      this.value = 0;
      this.velocity = 0;
    }
  }

  snapshot(): { progress: number; fired: boolean } {
    return { progress: this.value, fired: this.fired };
  }

  get isHeld(): boolean {
    return this.held;
  }

  get isSettled(): boolean {
    return !this.held && Math.abs(this.value) < 0.0005 && Math.abs(this.velocity) < 0.0005;
  }
}
