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
  return {
    tilt,
    scan: ramp(p, .21, .56),
    dusk: ramp(p, .11, .53),
    network,
    yaw: lerp(portrait ? .15 : .12, portrait ? .64 : .58, orbit) - network * .055,
    pitch: lerp(.104, .89, tilt) + network * .075,
    framing: portrait ? lerp(43, 78, pullback) + 14 * network : lerp(105, 112, pullback) + 18 * network,
    camX: portrait ? lerp(.15, .50, orbit) : lerp(.50, .52, orbit),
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

const interfaces = [
  { name: 'المقررات', point: [-24, 10, -17], open: .72, side: -1, row: 0 },
  { name: 'الجدول', point: [23, 6, -12], open: .77, side: 1, row: 0 },
  { name: 'الحضور', point: [18, .3, 8], open: .84, side: 1, row: 1 },
] as const satisfies readonly { name: string; point: Point; open: number; side: number; row: number }[];

/** The original architecture remains visible and keeps its coordinates as the digital layer aligns to it. */
export function paintCampusInterfaces(ctx: CanvasRenderingContext2D, w: number, h: number, p: number, project: CampusProjection, sans: string, palette: Readonly<{ ink: string; plate: string; stroke: string; label: string }>) {
  const portrait = w < h;
  if (p < .72) return;
  const xInset = portrait ? 17 : Math.max(29, w * .102);
  const plateWidth = portrait ? 78 : 113;
  const plateHeight = portrait ? 25 : 34;
  const { ink, plate, stroke, label } = palette;
  ctx.save();
  ctx.lineWidth = .8;
  ctx.font = `500 ${portrait ? 11 : 14}px ${sans}`;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'right'; ctx.direction = 'rtl';
  for (const seat of interfaces) {
    const opacity = ramp(p, seat.open, seat.open + .13);
    if (!opacity || (portrait && seat.row > 0 && h < 650)) continue;
    const [sx, sy] = project(seat.point);
    const plateX = seat.side < 0 ? xInset : w - xInset - plateWidth;
    const naturalY = portrait && h < 650 ? .361 : .292;
    const plateY = h * (naturalY + (seat.row ? (portrait ? .108 : .157) : 0));
    const nearX = seat.side < 0 ? plateX + plateWidth : plateX;
    const midX = nearX + (sx - nearX) * .46;
    ctx.globalAlpha = opacity * .57;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(midX, plateY); ctx.lineTo(nearX, plateY);
    ctx.strokeStyle = ink; ctx.stroke();
    ctx.beginPath(); ctx.arc(sx, sy, 4.6, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = opacity;
    ctx.beginPath(); ctx.arc(sx, sy, 1.65, 0, Math.PI * 2); ctx.fillStyle = ink; ctx.fill();
    ctx.fillStyle = plate; ctx.fillRect(plateX, plateY - plateHeight / 2, plateWidth, plateHeight);
    ctx.strokeStyle = stroke; ctx.strokeRect(plateX + .5, plateY - plateHeight / 2 + .5, plateWidth - 1, plateHeight - 1);
    const crossX = plateX + (portrait ? 11 : 13);
    ctx.strokeStyle = ink;
    ctx.beginPath(); ctx.moveTo(crossX - 3, plateY); ctx.lineTo(crossX + 3, plateY);
    ctx.moveTo(crossX, plateY - 3); ctx.lineTo(crossX, plateY + 3); ctx.stroke();
    ctx.fillStyle = label; ctx.fillText(seat.name, plateX + plateWidth - 9, plateY + .5);
  }
  ctx.restore();
}
