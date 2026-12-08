/**
 * The presets net (pure contract, no renderer) — WORLD REBUILD pins.
 *
 * Pins the layers that must never drift silently:
 *   · every duration that EXISTS in the world motion scale (@/brand/world,
 *     the mirror of world-contract.css) is used verbatim — the mobile
 *     motion scale is a consumer of the contract family, not a fork;
 *   · the mobile-only additions (exit, shimmer, spin, stagger) stay the
 *     documented values.
 */
import { describe, expect, it } from "@jest/globals";
import { dsEase, motion } from "@/design/tokens";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { clamp, durations, easings, pressFeedback, springs, stackAnimation, timing } from "./presets";

describe("durations — world contract alignment", () => {
  it("uses the world family verbatim where it exists", () => {
    expect(durations.micro).toBe(motion.micro); // 90 (world instant)
    expect(durations.fast).toBe(motion.fast); // 160 (world fast)
    expect(durations.base).toBe(motion.base); // 260 (world base)
    expect(durations.slow).toBe(motion.slow); // 420 (world slow)
    expect(durations.countUp).toBe(motion.slow); // 420 (world slow rung)
    expect(durations.press).toBe(motion.durationPress); // 90 (≤100ms law)
    expect(durations.entrance).toBe(motion.durationNav); // 260
  });

  it("keeps the world values the contract promises (guards the token source too)", () => {
    // the world contract: 90/160/260/420/700 + the ease-out curve
    expect(motion.micro).toBe(90);
    expect(motion.fast).toBe(160);
    expect(motion.base).toBe(260);
    expect(motion.slow).toBe(420);
    expect(motion.slower).toBe(700);
  });

  it("defines the mobile-only additions at the documented values (LIFE CONTRACT)", () => {
    expect(durations.exit).toBe(160);
    expect(durations.shimmer).toBe(1600); // life.shimmerMs
    expect(durations.shimmerPause).toBe(300);
    expect(durations.spin).toBe(900);
    expect(durations.staggerStep).toBe(48); // life.staggerMs
  });

  it("exits always beat entrances", () => {
    expect(durations.exit).toBeLessThanOrEqual(durations.entrance);
  });
});

describe("easings", () => {
  it("carries the world ease-out token as the lead curve", () => {
    // cubic-bezier(0.22, 1, 0.36, 1) — THE world ease-out
    expect(dsEase).toEqual([0.22, 1, 0.36, 1]);
    const ds = easings.ds as unknown as { factory?: unknown };
    expect(typeof ds.factory).toBe("function");
  });

  it("exposes the settle/crossfade/spring/loop curves", () => {
    expect(easings.outCubic).toBeTruthy();
    expect(easings.inOutCubic).toBeTruthy();
    expect(easings.spring).toBeTruthy();
    expect(easings.linear).toBeTruthy();
  });
});

describe("springs — physical parameters, one per feel", () => {
  it.each(["snappy", "default", "gentle"] as const)("%s is a valid reanimated spring config", (name) => {
    const s = springs[name];
    expect(s.mass).toBeGreaterThan(0);
    expect(s.damping).toBeGreaterThan(0);
    expect(s.stiffness).toBeGreaterThan(0);
    expect(s.overshootClamping).toBe(false);
  });

  it("orders snappy ≤ default ≤ gentle by settle time (damping ratio family)", () => {
    // a rough settle proxy: mass/stiffness × damping — snappy must be fastest
    const settle = (s: (typeof springs)[keyof typeof springs]) => (s.mass / s.stiffness) * s.damping;
    expect(settle(springs.snappy)).toBeLessThanOrEqual(settle(springs.default));
    expect(settle(springs.default)).toBeLessThanOrEqual(settle(springs.gentle));
  });
});

describe("timing / pressFeedback / clamp", () => {
  it("timing() bakes duration + the ds ease by default", () => {
    const cfg = timing(durations.fast);
    expect(cfg.duration).toBe(160); // world fast
    expect(cfg.easing).toBe(easings.ds);
  });

  it("timing() accepts an explicit curve", () => {
    expect(timing(10, easings.linear).easing).toBe(easings.linear);
  });

  it("pressFeedback carries the tactile travel + the dip family", () => {
    expect(pressFeedback.scale).toBeCloseTo(0.98);
    expect(pressFeedback.opacity).toBeCloseTo(0.92);
    expect(pressFeedback.travel).toBe(2); // --w-press-travel
  });

  it("clamps without the worklet util", () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(0.5, 0, 1)).toBe(0.5);
  });
});

describe("stackAnimation (reduce motion)", () => {
  it("keeps the platform default, and cross-fades when reduce motion is on", () => {
    expect(stackAnimation(false)).toBe("default");
    expect(stackAnimation(true)).toBe("fade");
  });
  it("the root navigator actually feeds it the OS setting", () => {
    const src = readFileSync(join(__dirname, "..", "..", "app", "_layout.tsx"), "utf8");
    expect(src).toMatch(/useReduceMotion\(\)/);
    expect(src).toMatch(/animation:\s*stackAnimation\(reducedMotion\)/);
  });
});
