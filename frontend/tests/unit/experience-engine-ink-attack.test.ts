/**
 * r397 A-3 — the ink attack physics (engine/inkAttack.ts), DOM-free.
 *
 * The contract under test: the wetness TARGET follows the nib's speed (slow
 * → wide wet ink, fast → thin) while a DAMPED SPRING eases the actual
 * wetness toward it — the attack never snaps, it overshoots slightly and
 * settles at the static formula. The lift bleed is one fixed bloom. Two
 * engines fed the same sample stream produce identical drops (the
 * determinism the ?seed=&t= frozen-time chains measure in the browser).
 */
import { describe, expect, it } from 'vitest';
import { InkAttack } from '../../src/components/landing/experience/engine/inkAttack';

describe('InkAttack spring-damped ink flow', () => {
  it('settles on the static formula: slow nib = wide wet ink, fast nib = thin', () => {
    const slow = new InkAttack();
    let drop = slow.sample({ distance: 0.001, pressure: 0.65, dtMs: 16 });
    for (let i = 0; i < 120; i += 1) drop = slow.sample({ distance: 0.001, pressure: 0.65, dtMs: 16 });
    /* speed ≈ 0 → wet ≈ 1: radius = 0.014 + 0.024 + 0.65·0.012 */
    expect(drop.speed).toBeCloseTo(0.018, 5);
    expect(drop.wet).toBeCloseTo(1 - 0.018, 2);
    expect(drop.radius).toBeCloseTo(0.014 + (1 - 0.018) * 0.024 + 0.65 * 0.012, 3);
    expect(drop.strength).toBeCloseTo(0.6 + (1 - 0.018) * 0.3, 3);

    const fast = new InkAttack();
    for (let i = 0; i < 120; i += 1) drop = fast.sample({ distance: 1, pressure: 0.65, dtMs: 16 });
    /* speed = 1 → wet ≈ 0: the thin line */
    expect(drop.wet).toBeCloseTo(0, 2);
    expect(drop.radius).toBeCloseTo(0.014 + 0.65 * 0.012, 3);
    expect(drop.radius).toBeLessThan(slow.sample({ distance: 0.001, pressure: 0.65 }).radius);
  });

  it('the attack eases in — never a snap — with a slight overshoot, then settles', () => {
    const ink = new InkAttack();
    ink.reset();
    /* a slow stroke after a dry start: the first drop is far from target */
    const first = ink.sample({ distance: 0, pressure: 0.5, dtMs: 16 });
    expect(first.wet).toBeLessThan(0.5); // the spring is still climbing
    let maxWet = first.wet;
    for (let i = 0; i < 120; i += 1) {
      maxWet = Math.max(maxWet, ink.sample({ distance: 0, pressure: 0.5, dtMs: 16 }).wet);
    }
    expect(maxWet).toBeGreaterThan(1); // a real spring overshoots its target…
    expect(maxWet).toBeLessThan(1.2); // …but stays bounded
    expect(ink.sample({ distance: 0, pressure: 0.5, dtMs: 16 }).wet).toBeCloseTo(1, 2);
  });

  it('a speed step eases through the change instead of teleporting the width', () => {
    const ink = new InkAttack();
    for (let i = 0; i < 120; i += 1) ink.sample({ distance: 0, pressure: 0.5, dtMs: 16 }); // wet ≈ 1
    const step = ink.sample({ distance: 1, pressure: 0.5, dtMs: 16 }); // sudden fast stroke
    expect(step.wet).toBeGreaterThan(0.5); // still wet — the width thins over the next ticks
    expect(step.wet).toBeLessThan(1.05);
    let wet = step.wet;
    for (let i = 0; i < 60; i += 1) wet = ink.sample({ distance: 1, pressure: 0.5, dtMs: 16 }).wet;
    expect(wet).toBeCloseTo(0, 1);
  });

  it('pressure weights the ink, the lift bleed is one fixed bloom', () => {
    const ink = new InkAttack();
    const heavy = ink.sample({ distance: 0.01, pressure: 1, dtMs: 16 });
    ink.reset();
    const light = ink.sample({ distance: 0.01, pressure: 0, dtMs: 16 });
    expect(heavy.radius - light.radius).toBeCloseTo(0.012, 5);
    expect(heavy.pixelRadius - light.pixelRadius).toBeCloseTo(8, 5);
    const bleed = ink.liftBleed();
    expect(bleed).toEqual({ radius: 0.05, strength: 0.22, pixelRadius: 30 });
  });

  it('identical sample streams produce identical drops (determinism)', () => {
    const a = new InkAttack();
    const b = new InkAttack();
    const stream = Array.from({ length: 40 }, (_, i) => ({
      distance: (i % 7) / 100,
      pressure: ((i * 13) % 10) / 10,
      dtMs: 8 + (i % 5) * 4,
    }));
    const da = stream.map((s) => a.sample(s));
    const db = stream.map((s) => b.sample(s));
    expect(JSON.stringify(da)).toBe(JSON.stringify(db));
  });
});
