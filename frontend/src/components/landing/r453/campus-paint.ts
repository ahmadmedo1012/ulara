import { CAMPUS_ARCHITECTURE, CAMPUS_FACES, CAMPUS_PARCELS, CAMPUS_PATHS, CAMPUS_TAGS } from './campus-geometry';
import type { Face, Point } from './campus-geometry';
import { campusFrame, createCampusRoute, lerp, paintCampusInterfaces, ramp, saturate } from './campus-choreography';
import type { XY } from './campus-choreography';
type RGB = readonly [number, number, number];
const PETROL: RGB = [5, 36, 36];
const LIME: RGB = [171, 255, 2];
const INK: RGB = [1, 12, 12];
const PAPER: RGB = [240, 240, 240];
const colors: Record<Face['material'], [RGB, RGB]> = {
  roof: [[25, 43, 39], [48, 86, 75]],
  wall: [[9, 26, 25], [17, 55, 51]],
  side: [[16, 35, 32], [27, 72, 61]],
  glass: [[13, 34, 30], [15, 50, 53]],
  window: [[131, 152, 115], [157, 212, 104]],
  metal: [[34, 48, 42], [42, 84, 77]],
  garden: [[9, 28, 24], [25, 66, 45]],
  rib: [[32, 54, 48], [95, 146, 125]],
};

const maxFacePoints = Math.max(...CAMPUS_FACES.map(({ points }) => points.length));
const sortedFaces = CAMPUS_FACES.map((face, index) => {
  const depthAnchor = face.depthAnchor ?? [
    face.points.reduce((sum, point) => sum + point[0], 0) / face.points.length,
    0,
    face.points.reduce((sum, point) => sum + point[2], 0) / face.points.length,
  ] as const;
  return { face, depthAnchor, index, depth: 0 };
});
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rgba = ([r,g,b]: RGB, a = 1) => `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;

const campusInterfacePalette = { ink: rgba(LIME), plate: rgba(PETROL, .89), stroke: rgba(LIME, .56), label: rgba(PAPER) };
const routes = CAMPUS_PATHS.map(createCampusRoute);
const pathX = new Float64Array(maxFacePoints);
const pathY = new Float64Array(maxFacePoints);

// Repeatable survey dust. It never animates on a timer: progress advances the particles.
const dust = Array.from({ length: 238 }, (_, i) => {
  const rand = (j: number) => { const n = Math.sin(j * 78.233) * 43758.5453; return n - Math.floor(n); };
  return { x: rand(i * 4 + 1) * 111 - 56, y: rand(i * 4 + 2) * 14 + .1, z: rand(i * 4 + 3) * 76 - 37, phase: rand(i * 4 + 4) };
});

export function paintCampus(ctx: CanvasRenderingContext2D, w: number, h: number, input: number, mono: string, sans: string) {
  if (w < 1 || h < 1) return;
  const p = saturate(Number.isFinite(input) ? input : 0);
  const portrait = w / h < 1;
  const { tilt: lift, scan, dusk, network, yaw, pitch, framing, camX: reframeX, camY: reframeY } = campusFrame(p, portrait);
  const sin = Math.sin(yaw), cos = Math.cos(yaw), vertical = Math.sin(pitch), rise = Math.cos(pitch);
  const scale = Math.min(w / framing, h / (portrait ? 74 : lerp(57, 62, network)));
  const camX = w * reframeX;
  const camY = h * reframeY;
  const perspective = lerp(.004, .002, lift) - network * .0012;
  const depthOf = (point: Point) => point[0] * sin + point[2] * cos;
  const project = (point: Point): XY => {
    const u = point[0] * cos - point[2] * sin;
    const v = depthOf(point);
    // A restrained perspective lens, never near the plane singularity.
    const lens = 1 + v * perspective;
    return [camX + u * scale * lens, camY + (v * vertical - point[1] * rise) * scale * lens];
  };
  const trace = (points: readonly Point[], closed = false) => {
    ctx.beginPath();
    points.forEach((point, i) => { const [x, y] = project(point); if (i === 0) ctx.moveTo(x,y); else ctx.lineTo(x,y); });
    if (closed) ctx.closePath();
  };

  // Cinematic horizon fades into a near-black technical survey as the camera rises.
  const horizon = lerp(.56, .13, lift);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, rgba(mix([137, 163, 162], [6, 29, 29], dusk)));
  sky.addColorStop(horizon, rgba(mix([205, 222, 190], [13, 43, 40], dusk)));
  sky.addColorStop(Math.min(.94, horizon + lerp(.019, .42, lift)), rgba(mix([4, 20, 19], [6, 26, 25], dusk)));
  sky.addColorStop(1, rgba(INK));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  const ray = ctx.createRadialGradient(w * .8, h * horizon, 0, w * .8, h * horizon, Math.max(w,h) * .57);
  ray.addColorStop(0, rgba(mix([247, 245, 202], [125, 194, 135], dusk), lerp(.44,.13,dusk)));
  ray.addColorStop(1, rgba(PETROL, 0));
  ctx.fillStyle = ray; ctx.fillRect(0, 0, w, h);

  const plot: readonly Point[] = [[-51,0,-36],[51,0,-36],[51,0,36],[-51,0,36]];
  trace(plot, true);
  ctx.fillStyle = rgba(mix([18,34,30], [10,38,34], lift)); ctx.fill();
  if (lift > .025) {
    const gridAlpha = .065 * lift + scan * .09;
    ctx.strokeStyle = rgba([175, 227, 195], gridAlpha); ctx.lineWidth = .65;
    for (let x = -72; x <= 72; x += 6) { trace([[x,0,-54],[x,0,54]]); ctx.stroke(); }
    for (let z = -54; z <= 54; z += 6) { trace([[-72,0,z],[72,0,z]]); ctx.stroke(); }
  }
  const plotColors = { lawn: [20,51,39], paving: [35,68,58], water: [9,55,58], court: [29,63,46] } as const;
  for (const parcel of CAMPUS_PARCELS) {
    trace(parcel.points, true);
    ctx.fillStyle = rgba(mix([12, 29, 27], plotColors[parcel.kind], lift), .85); ctx.fill();
    if (parcel.kind !== 'lawn' && scan > 0) {ctx.strokeStyle = rgba([119, 207, 155], .26 * scan); ctx.stroke();}
  }

  if (scan > 0) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [i, points] of CAMPUS_PATHS.entries()) {
      trace(points);
      ctx.strokeStyle = rgba(LIME, (.083 + network * .085) * scan); ctx.lineWidth = 6; ctx.stroke();
      ctx.strokeStyle = rgba(LIME, .52 * network * scan); ctx.lineWidth = 1; ctx.stroke();
      ctx.setLineDash([5, 5]); ctx.lineDashOffset = -p * 85 - i * 7;
      ctx.strokeStyle = rgba(LIME, .68 * scan * (1 - network * .56)); ctx.lineWidth = 1; ctx.stroke();
      ctx.setLineDash([]);
      const route = routes[i];
      if (!route) continue;
      for (let n = 0; n < (portrait ? 2 : 3); n++) {
        const t = (p * (1.8 + .14 * i) + n * .29 + i * .19) % 1;
        const visibility = ramp(t, 0, .12) * (1 - ramp(t, .84, 1)) * scan;
        const [x,y] = project(route(t));
        ctx.beginPath(); ctx.arc(x,y, 3.6, 0, Math.PI * 2); ctx.fillStyle = rgba(LIME,.17 * visibility); ctx.fill();
        ctx.beginPath(); ctx.arc(x,y, 1.4, 0, Math.PI * 2); ctx.fillStyle = rgba(LIME,.94 * visibility); ctx.fill();
      }
    }
  }

  // Long ground shadows make the first frame a low-camera silhouette.
  if (lift < 1) {
    const shade = .13 * (1 - ramp(lift, .15, 1));
    for (const [x,z,d,b] of [[-24,-18,22,14],[23,-18,19,18],[-39,12,12,11],[40,17,14,11]] as const) {
      trace([[x-d,0,z],[x+d,0,z],[x+d-18,0,z+b+16],[x-d-18,0,z+b+16]],true);
      ctx.fillStyle = rgba(INK,shade); ctx.fill();
    }
  }
  const depthTilt = Math.tan(pitch);
  for (const item of sortedFaces) item.depth = depthOf(item.depthAnchor) + item.depthAnchor[1] * depthTilt * .68;
  sortedFaces.sort((a,b) => (a.depth - b.depth) || (a.index - b.index));
  const fillByMaterial = {} as Record<Face['material'], string>;
  for (const material of Object.keys(colors) as Face['material'][]) {
    const [nearColor, mapColor] = colors[material];
    fillByMaterial[material] = rgba(mix(nearColor, mapColor, lift), material === 'window' ? .87 : 1);
  }
  const traceFace = (length: number) => {
    ctx.beginPath();
    ctx.moveTo(pathX[0]!, pathY[0]!);
    for (let i = 1; i < length; i++) ctx.lineTo(pathX[i]!, pathY[i]!);
    ctx.closePath();
  };
  for (const {face, depthAnchor, index} of sortedFaces) {
    const { points, material } = face;
    const activeWindow = material === 'window';
    // Stable occupied windows keep the architecture still. A few brighten smoothly as the routes come online.
    const wasLitAtOpening = (index % 19) / 18 <= .82 + Math.sin(index) * .14;
    const glow = !activeWindow || wasLitAtOpening ? 1 : ramp(p, .18 + (index % 7) * .022, .50 + (index % 7) * .022);
    if (!glow) continue;
    let sharedOutside = 15;
    for (let i = 0; i < points.length; i++) {
      const [x,y] = project(points[i]!);
      pathX[i] = x;
      pathY[i] = y;
      // Pad for the stroke. A face wholly past any one edge cannot paint a visible pixel.
      sharedOutside &= (x < -4 ? 1 : 0) | (x > w + 4 ? 2 : 0) | (y < -4 ? 4 : 0) | (y > h + 4 ? 8 : 0);
    }
    if (sharedOutside) continue;
    traceFace(points.length);
    ctx.fillStyle = fillByMaterial[material];
    if (activeWindow) ctx.globalAlpha = glow;
    ctx.fill();
    if (material === 'rib') continue;
    if (activeWindow) {
      const [a,b,c,d] = points;
      if (a && b && c && d) {
        const x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2;
        trace([[x, a[1], z], [x, c[1], z]]);
        ctx.strokeStyle = rgba(PETROL,.74); ctx.lineWidth = .75; ctx.stroke();
        traceFace(points.length);
      }
    }
    const wire = scan * (.53 + .47 * ramp(p, .23 + depthAnchor[0]*.002, .63 + depthAnchor[0]*.002));
    ctx.lineWidth = material === 'glass' ? .5 : .77;
    const edgeAlpha = material === 'garden' ? .03 + wire * .18 : .12 + wire * .66;
    ctx.strokeStyle = rgba(mix([119, 157, 137], [209, 246, 221], wire), edgeAlpha); ctx.stroke();
    if (activeWindow) ctx.globalAlpha = 1;
  }

  if (scan > .01) {
    // Architectural lighting emerges with the survey, well after the opening silhouette.
    ctx.strokeStyle = rgba([197, 241, 213], ramp(p, .19, .67) * (.30 + network * .17));
    ctx.lineWidth = .7;
    for (const detail of CAMPUS_ARCHITECTURE) { trace(detail); ctx.stroke(); }
    for (const [i, d] of dust.entries()) {
      if (portrait && i % 2) continue;
      const alpha = (.35 + .65 * Math.sin((p + d.phase) * Math.PI) ** 2) * scan;
      const [x,y] = project([d.x, d.y + Math.sin(p*9+d.phase*5)*.8, d.z]);
      ctx.fillStyle = rgba(d.phase > .86 ? LIME : PAPER, alpha * .66);
      ctx.fillRect(x, y, d.phase > .95 ? 1.22 : .72, d.phase > .95 ? 1.22 : .72);
    }
  }

  // Keep the Arabic title area usable without fading the campus centre into a black panel.
  const vignette = ctx.createLinearGradient(0,h*.57,0,h);
  vignette.addColorStop(0,rgba(INK,0));
  vignette.addColorStop(.58,rgba(INK, .21));
  vignette.addColorStop(1,rgba(INK, .87));
  ctx.fillStyle = vignette; ctx.fillRect(0,h*.57,w,h*.43);

  ctx.font = `500 ${portrait ? 9 : 11}px ${mono}`;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.direction = 'ltr';
  for (const tag of CAMPUS_TAGS) {
    const alpha = ramp(p, tag.from, tag.from + .12) * (1 - ramp(p, .64, .77));
    if (alpha < .01) continue;
    const [sx, sy] = project(tag.point);
    const onStage = ramp(sx, 0, 22) * (1 - ramp(sx, w - 22, w)) * ramp(sy, h * .09, h * .16) * (1 - ramp(sy, h * .58, h * .67));
    if (onStage < .01) continue;
    ctx.globalAlpha = onStage;
    const width = Math.ceil(ctx.measureText(tag.label).width) + 16;
    const textX = Math.max(12, Math.min(w - width - 12, sx + tag.dx * (portrait ? .54 : 1)));
    const textY = Math.max(h * .175, sy + tag.dy * (portrait ? 1.17 : 1));
    ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(sx,textY); ctx.lineTo(textX,textY);
    ctx.strokeStyle = rgba(LIME,.6 * alpha); ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(sx,sy,3,0,Math.PI*2); ctx.fillStyle = rgba(LIME,.9*alpha); ctx.fill();
    ctx.fillStyle = rgba(PETROL,.91 * alpha); ctx.fillRect(textX,textY-10,width,20);
    ctx.strokeStyle = rgba(LIME,.42 * alpha); ctx.strokeRect(textX+.5,textY-9.5,width-1,19);
    ctx.fillStyle = rgba(PAPER,alpha); ctx.fillText(tag.label,textX+8,textY+.5);
  }
  ctx.globalAlpha = 1;
  paintCampusInterfaces(ctx, w, h, p, project, sans, campusInterfacePalette);
}
