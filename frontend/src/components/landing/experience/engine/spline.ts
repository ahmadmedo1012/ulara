import type { Point2D } from './types';

/** Catmull-Rom spline interpolation for smooth calligraphy ink strokes */
export function catmullRomSpline(points: readonly Point2D[], subdivisions = 6): Point2D[] {
  if (points.length < 2) return [...points];
  const out: Point2D[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;
    for (let s = 0; s < subdivisions; s++) {
      const t = s / subdivisions;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      out.push({ x, y, pressure: p1.pressure ?? 0.5 });
    }
  }
  out.push(points[points.length - 1]!);
  return out;
}

export function pointsToSvgPath(points: readonly Point2D[]): string {
  if (points.length === 0) return '';
  const fmt = (n: number) => n.toFixed(1);
  const first = points[0]!;
  if (points.length === 1) return `M${fmt(first.x)} ${fmt(first.y)}`;

  const commands = [`M${fmt(first.x)} ${fmt(first.y)}`];
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    commands.push(
      `C${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(p2.x)} ${fmt(p2.y)}`,
    );
  }
  return commands.join(' ');
}
