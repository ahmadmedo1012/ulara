import type { Point } from './campus-geometry';

export type XY = readonly [number, number];
export type CampusProjection = (point: Point) => XY;

export const saturate = (value: number) => Math.max(0, Math.min(1, value));
export const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
export const ramp = (value: number, from: number, to: number) => {
  const t = saturate((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** One continuous gesture, contained in the original three-title scroll range. */
export function campusFrame(p: number, portrait: boolean) {
  const tilt = ramp(p, .035, .61);
  const orbit = ramp(p, .085, .72);
  const pullback = ramp(p, .11, .72);
  const network = ramp(p, .67, .96);
  const survey = ramp(p, .09, .32);
  return {
    tilt,
    scan: ramp(p, .21, .56),
    dusk: ramp(p, .11, .53),
    network,
    yaw: lerp(portrait ? .15 : .12, portrait ? .64 : .58, orbit) - network * .055 + survey * .074,
    pitch: lerp(.104, .89, tilt) + network * .075 + survey * .12,
    // The phone starts on more of the original courtyard, rather than
    // cropping in on one roof before the academic plan is introduced.
    framing: portrait ? lerp(57, 78, pullback) + 14 * network + survey * 3 : lerp(105, 112, pullback) + 18 * network + survey * 4,
    camX: portrait ? lerp(.33, .50, orbit) : lerp(.50, .52, orbit),
    camY: lerp(.55, .469, tilt) + network * (portrait ? -.018 : .04),
  };
}

// A traveller traverses a complete campus route, not a per-segment loop.
// Fade at each terminus so repeats never teleport a visible lime mark.
export function createCampusRoute(points: readonly Point[]) {
  const spans = points.slice(1).map((b, i) => {
    const a = points[i]!;
    return { a, b, length: Math.hypot(b[0] - a[0], b[2] - a[2]), end: 0 };
  });
  const length = spans.reduce((sum, span) => { span.end = sum + span.length; return span.end; }, 0);
  return (phase: number): Point => {
    const distance = saturate(phase) * length;
    const span = spans.find(({ end }) => end >= distance) ?? spans.at(-1);
    if (!span) return points[0] ?? [0, 0, 0];
    const t = (distance - span.end + span.length) / (span.length || 1);
    return [lerp(span.a[0], span.b[0], t), .15, lerp(span.a[2], span.b[2], t)];
  };
}
