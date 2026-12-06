/**
 * inkAttack.ts — the nib's ink attack physics (r397 A-3).
 *
 * The ink does not snap to the nib's speed. The WETNESS TARGET is set by
 * speed (a slow nib lays wide wet ink, a fast one a thin line) and a damped
 * spring pulls the actual wetness toward it — the attack eases in with a
 * slight overshoot, the same spring family as the retention ring's release
 * in engine/hold.ts. Pressure adds ink weight on top; the lift bleed is one
 * fixed wet bloom where the pen raises.
 *
 * Pure and synchronous: `sample()` is driven by the caller's pointer stream
 * (or a replayed one), so the whole contract is unit-testable without a DOM
 * and identical input streams produce identical drops — the determinism the
 * `?seed=&t=` frozen-time chains rely on.
 */

export interface InkAttackOptions {
  /** damped-spring attack: stiffness and damping (0..1 per 60fps tick) */
  readonly stiffness?: number;
  readonly damping?: number;
  /** GL splat radius at zero wetness / zero pressure (viewport units) */
  readonly baseRadius?: number;
  /** extra GL radius per unit wetness */
  readonly wetSpread?: number;
  /** extra GL radius per unit pressure */
  readonly pressureGain?: number;
  /** the lift bleed bloom */
  readonly bleedRadius?: number;
  readonly bleedStrength?: number;
  readonly bleedPixelRadius?: number;
}

export interface InkSample {
  /** viewport-normalised distance moved since the previous sample */
  readonly distance: number;
  /** stylus pressure 0..1 (a mouse reads the caller's fallback, 0.65) */
  readonly pressure: number;
  /** ms since the previous sample (spring steps are tick-normalised) */
  readonly dtMs?: number;
}

export interface InkDrop {
  /** WebGL splat radius (viewport units) */
  readonly radius: number;
  /** WebGL splat strength */
  readonly strength: number;
  /** Canvas2D splat radius (px) */
  readonly pixelRadius: number;
  /** the eased wetness — overshoots its target slightly, then settles */
  readonly wet: number;
  /** the raw speed proxy 0..1 (1 = fast → thin) */
  readonly speed: number;
}

export interface InkBleed {
  readonly radius: number;
  readonly strength: number;
  readonly pixelRadius: number;
}

export class InkAttack {
  private readonly k: number;
  private readonly damping: number;
  private readonly baseRadius: number;
  private readonly wetSpread: number;
  private readonly pressureGain: number;
  private readonly bleed: InkBleed;
  private wet = 0;
  private velocity = 0;

  constructor(options: InkAttackOptions = {}) {
    this.k = options.stiffness ?? 0.35;
    this.damping = options.damping ?? 0.55;
    this.baseRadius = options.baseRadius ?? 0.014;
    this.wetSpread = options.wetSpread ?? 0.024;
    this.pressureGain = options.pressureGain ?? 0.012;
    this.bleed = {
      radius: options.bleedRadius ?? 0.05,
      strength: options.bleedStrength ?? 0.22,
      pixelRadius: options.bleedPixelRadius ?? 30,
    };
  }

  /**
   * One pointer sample: the speed proxy sets the wetness TARGET and the
   * damped spring eases the actual wetness toward it.
   */
  sample({ distance, pressure, dtMs = 16 }: InkSample): InkDrop {
    const dt = Math.min(64, Math.max(0, dtMs)) / (1000 / 60); // ticks
    const speed = Math.min(1, Math.max(0, distance) * 18);
    const target = 1 - speed;
    /* damped spring toward the target: v += k·(target − wet)·dt; v *= d^dt */
    this.velocity += this.k * (target - this.wet) * dt;
    this.velocity *= Math.pow(this.damping, dt);
    this.wet += this.velocity * dt;
    const p = Math.min(1, Math.max(0, pressure));
    return {
      radius: this.baseRadius + Math.max(0, this.wet) * this.wetSpread + p * this.pressureGain,
      strength: 0.6 + Math.max(0, this.wet) * 0.3,
      pixelRadius: 12 + p * 8 + Math.max(0, this.wet) * 10,
      wet: this.wet,
      speed,
    };
  }

  /** the fixed wet bloom laid where the pen lifts */
  liftBleed(): InkBleed {
    return this.bleed;
  }

  /** a new stroke: the spring starts dry and attacks into the first sample */
  reset(): void {
    this.wet = 0;
    this.velocity = 0;
  }
}
