/**
 * InkPlate — the r397 engraved ink plates for error and empty states.
 *
 * Procedural SVG from the ink-world generator (seed 20261206): the Three
 * Two-Desks figures (bible states in generated-errors.ts) drawn as
 * engraved strokes — hatched shading, jittered Perlin-seeded frame,
 * gold seal, and the two resinous bronze plants (engraved fronds on
 * the gold seat) flanking the ground line — palette-free (paint via
 * CSS tokens: --text for ink, --gold-ink for the seal/fronds).
 * Decorative by default (aria-hidden, like the
 * mk-ill kit); pass `title` for role=img with an Arabic accessible name.
 * Fixed 400×260 viewBox → zero layout shift (CLS-safe). RTL: centred
 * compositions, direction-neutral.
 */
import type { ReactNode } from 'react';
import { INK_ERRORS_SEED, INK_FACES, INK_PLATES, type InkFigureSpec } from './generated-errors';
import './ink-plate.css';

const r = (n: number) => Math.round(n);

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Face = (typeof INK_FACES)[keyof typeof INK_FACES];

function faceFor(kind: string, state: string) {
  const key = `${kind}/${state}` as keyof typeof INK_FACES;
  return INK_FACES[key] ?? (INK_FACES['student/curious'] as Face);
}

/** Irregular inked frame (Perlin-seeded jitter) on the 400×260 stage. */
function framePath(seed: number) {
  const rand = mulberry32(INK_ERRORS_SEED + seed * 31);
  const segs = 8;
  const pts: [number, number][] = [];
  for (let i = 0; i <= segs; i += 1) pts.push([r((i / segs) * 400), r((rand() - 0.5) * 5 + 4)]);
  for (let i = 1; i <= segs; i += 1) pts.push([r(396 + (rand() - 0.5) * 5), r((i / segs) * 260)]);
  for (let i = segs - 1; i >= 0; i -= 1) pts.push([r((i / segs) * 400), r(256 + (rand() - 0.5) * 5)]);
  for (let i = segs - 1; i >= 1; i -= 1) pts.push([r(4 + (rand() - 0.5) * 5), r((i / segs) * 260)]);
  return pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join('') + 'Z';
}

function hullPath(cx: number, scale: number, kind: string, posture: number) {
  const lean = (1 - posture) * -14 * scale;
  const shoulder = (kind === 'dean' ? 76 : kind === 'professor' ? 66 : 70) * scale;
  const waist = (kind === 'dean' ? 54 : kind === 'professor' ? 46 : 50) * scale;
  const skirt = (kind === 'dean' ? 88 : kind === 'professor' ? 72 : 78) * scale;
  const top = 52 * scale;
  const base = 216 * scale;
  const L = (w: number) => r(cx + w + lean);
  return [
    `M${L(-shoulder)} ${r(top)}`,
    `Q${L(-shoulder - 4)} ${r(top + 44 * scale)} ${L(-waist)} ${r(top + 102 * scale)}`,
    `Q${L(-(waist + (skirt - waist) * 0.4))} ${r(top + 146 * scale)} ${L(-skirt)} ${r(base)}`,
    `L${L(skirt)} ${r(base)}`,
    `Q${L(waist + (skirt - waist) * 0.4)} ${r(top + 146 * scale)} ${L(waist)} ${r(top + 102 * scale)}`,
    `Q${L(shoulder + 4)} ${r(top + 44 * scale)} ${L(shoulder)} ${r(top)}`,
    `Q${L(0)} ${r(top - 22 * scale)} ${L(-shoulder)} ${r(top)}Z`,
  ].join('');
}

function faceGroup(cx: number, scale: number, face: Face, rand: () => number): ReactNode {
  const fy = 52 * scale;
  const by = fy - face.browLift * 9 * scale + (rand() - 0.5) * 1.2;
  const slant = Math.tan((face.browAngleDeg * Math.PI) / 180) * 26 * scale;
  const brow = `M${r(cx - 38 * scale)} ${r(by + slant)}L${r(cx - 11 * scale)} ${r(by - slant)}` +
    `M${r(cx + 11 * scale)} ${r(by - slant)}L${r(cx + 38 * scale)} ${r(by + slant)}`;
  const ry = Math.max(1, 4 * face.eyeOpen * scale);
  const eye = `M${r(cx - 26 * scale)} ${r(fy + 10 * scale - ry)}a${r(8 * scale)} ${r(ry)} 0 1 0 ${r(16 * scale)} 0a${r(8 * scale)} ${r(ry)} 0 1 0 ${r(-16 * scale)} 0` +
    `M${r(cx + 10 * scale)} ${r(fy + 10 * scale - ry)}a${r(8 * scale)} ${r(ry)} 0 1 0 ${r(16 * scale)} 0a${r(8 * scale)} ${r(ry)} 0 1 0 ${r(-16 * scale)} 0`;
  const my = fy + 26 * scale + (rand() - 0.5) * 1.2;
  const mouth = `M${r(cx - 14 * scale)} ${r(my)}Q${cx} ${r(my - face.mouthCurve * 10 * scale)} ${r(cx + 14 * scale)} ${r(my)}`;
  const n = Math.floor(face.cheekHatch * 4);
  let hatch = '';
  for (let i = 0; i < n; i += 1) {
    hatch += `M${r(cx - 27 * scale - i * 2)} ${r(fy + 14 * scale + i * 3)}L${r(cx - 23 * scale - i * 2)} ${r(fy + 8 * scale + i * 3)}`;
  }
  return (
    <g transform={`rotate(${face.headTiltDeg} ${cx} ${r(fy)})`}>
      <path d={brow} fill="none" strokeWidth={2} />
      <path d={eye} fill="none" strokeWidth={2} />
      <path d={mouth} fill="none" strokeWidth={2} />
      <path d={hatch} fill="none" strokeWidth={1} />
    </g>
  );
}

function sealPath(cx: number, cy: number) {
  const pts: string[] = [];
  for (let i = 0; i < 16; i += 1) {
    const rad = i % 2 === 0 ? 12 : 5;
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    pts.push(`${i === 0 ? 'M' : 'L'}${r(cx + Math.cos(a) * rad)} ${r(cy + Math.sin(a) * rad)}`);
  }
  return pts.join('') + 'Z';
}

/** Engraved botanical sprig — the plate's «resinous bronze plants»
 * (النباتات البرونزية الراتنجية): a bent stem with tapering hatched
 * leaflets, drawn as hair strokes and painted through the gold seat
 * (.ink-frond → --gold-ink). Deterministic per plate (the caller's
 * seeded rand); direction-neutral via `dir`. */
function frondPath(x: number, y: number, scale: number, dir: number, rand: () => number) {
  const h = 64 * scale;
  const bend = (10 + rand() * 8) * scale * dir;
  const p0: [number, number] = [x, y];
  const p1: [number, number] = [x + bend, y - h * 0.55];
  const p2: [number, number] = [x + bend * 1.6, y - h];
  const stem = `M${r(p0[0])} ${r(p0[1])}Q${r(p1[0])} ${r(p1[1])} ${r(p2[0])} ${r(p2[1])}`;
  let leaves = '';
  const n = 5;
  for (let i = 1; i <= n; i += 1) {
    const t = i / (n + 1);
    const px = (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0];
    const py = (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1];
    const ll = (15 - i * 1.7) * scale;
    const la = -1.05 + (rand() - 0.5) * 0.3;
    leaves += `M${r(px)} ${r(py)}l${r(Math.cos(la) * ll * dir)} ${r(Math.sin(la) * ll)}`;
    leaves += `M${r(px)} ${r(py)}l${r(-Math.cos(la) * ll * 0.75 * dir)} ${r(Math.sin(la) * ll * 0.75)}`;
  }
  return stem + leaves;
}

function sceneProps(scene: string, rand: () => number): ReactNode {
  if (scene === 'papers') {
    return (
      <g>
        {[0, 1, 2, 3].map((i) => {
          const a = -0.9 + i * 0.45 + (rand() - 0.5) * 0.2;
          const px = 200 + Math.cos(a) * 110;
          const py = 200 + Math.sin(a) * 26;
          const s = 10 + (rand() - 0.5) * 4;
          return <path key={i} d={`M${r(px - s)} ${r(py)}h${r(2 * s)}v${r(2 * s)}h${r(-2 * s)}Z`} fill="none" strokeWidth={1} />;
        })}
        <path d="M64 244L160 232L240 238L312 232L352 240" fill="none" strokeWidth={1} strokeDasharray="0.1 6" strokeLinecap="round" />
      </g>
    );
  }
  if (scene === 'gate') {
    return (
      <g>
        <path d="M120 232V96H280V232" fill="none" strokeWidth={2} />
        <path d="M140 232V116H260V232" fill="none" strokeWidth={1} />
        <path d="M200 96v136M140 164h120M140 198h120" fill="none" strokeWidth={1} />
        <path d="M184 190h32v-32h-32Z" fill="none" strokeWidth={1} />
        <path d="M60 232h280" fill="none" strokeWidth={1} />
      </g>
    );
  }
  if (scene === 'lamp') {
    return (
      <g>
        <path d="M292 232V120" fill="none" strokeWidth={2} />
        <path d="M272 120h40l-8-24h-24Z" fill="none" strokeWidth={2} />
        <path d="M280 142l-14 18M292 144v22M304 142l14 18" fill="none" strokeWidth={1} />
        <path d="M116 222h108v-14l-12 8H116Z" fill="none" strokeWidth={1} />
      </g>
    );
  }
  if (scene === 'office') {
    return (
      <g>
        <path d="M52 232h296" fill="none" strokeWidth={2} />
        <path d="M64 214h44M292 214h44M64 198h88M248 198h88" fill="none" strokeWidth={1} />
        <path d="M52 160h296M52 160v-18h296v18" fill="none" strokeWidth={1} />
      </g>
    );
  }
  if (scene === 'search' || scene === 'library') {
    return (
      <g>
        <path d="M250 232V110M250 110a26 26 0 1 1 0 52 26 26 0 0 1 0-52Z" fill="none" strokeWidth={2} />
        <path d="M266 148l22 26" fill="none" strokeWidth={2} />
        <path d="M60 140h120M60 164h120M60 188h90" fill="none" strokeWidth={1} strokeDasharray="0.1 6" strokeLinecap="round" />
      </g>
    );
  }
  if (scene === 'community') {
    return (
      <g>
        <path d="M110 120c0-22 16-36 36-36s36 14 36 36-14 46-36 46-36-24-36-46Z" fill="none" strokeWidth={1} />
        <path d="M258 120c0-22 16-36 36-36s36 14 36 36-14 46-36 46-36-24-36-46Z" fill="none" strokeWidth={1} />
        <path d="M146 180v-20M294 180v-20" fill="none" strokeWidth={1} strokeDasharray="0.1 6" strokeLinecap="round" />
      </g>
    );
  }
  if (scene === 'courses' || scene === 'research' || scene === 'bell') {
    return (
      <g>
        <path d="M240 120h96v56H240Z" fill="none" strokeWidth={2} />
        <path d="M240 136h96M240 152h70" fill="none" strokeWidth={1} />
        <path d="M288 84a16 16 0 0 1 16 16v10a8 8 0 0 0 8 8H264a8 8 0 0 0 8-8V100a16 16 0 0 1 16-16Z" fill="none" strokeWidth={1} />
      </g>
    );
  }
  return (
    <g>
      <path d="M80 232h240" fill="none" strokeWidth={1} />
      <path d="M120 160h160M120 182h160M140 204h120" fill="none" strokeWidth={1} strokeDasharray="0.1 6" strokeLinecap="round" />
    </g>
  );
}

export function InkPlate({ plate, title, className }: { plate: string; title?: string; className?: string }): ReactNode {
  const spec = INK_PLATES.find((p) => p.id === plate) ?? INK_PLATES[0]!;
  const rand = mulberry32(INK_ERRORS_SEED + spec.seed * 977);
  const hatch: ReactNode[] = [];
  for (let i = 0; i < 6; i += 1) {
    hatch.push(
      <path key={i} d={`M${r(24 + i * 62)} 244l26-8`} fill="none" strokeWidth={1} opacity="0.2" />,
    );
  }
  const decorative = title === undefined;
  return (
    <span
      className={['ink-plate', className ?? ''].filter(Boolean).join(' ')}
      role={decorative ? undefined : 'img'}
      aria-label={title}
      aria-hidden={decorative ? true : undefined}
    >
      <svg
        viewBox="0 0 400 260"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
        {/* seeded inked frame (Perlin jitter) + hatched ground + gold seal */}
        <path d={framePath(spec.seed)} fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        {hatch}
        <path d={sealPath(364, 28)} fill="none" strokeWidth={1} className="ink-seal" />
        {/* the resinous bronze plants — two engraved fronds flanking
            the ground line (gold seat, hair strokes) */}
        <path d={frondPath(58, 238, 1, 1, rand)} fill="none" strokeWidth={1} className="ink-frond" />
        <path d={frondPath(342, 238, 1, -1, rand)} fill="none" strokeWidth={1} className="ink-frond" />
        {spec.figures.map((fig: InkFigureSpec, i: number) => {
          const face = faceFor(fig.kind, fig.state);
          return (
            <g key={i}>
              <path d={hullPath(fig.x, fig.scale, fig.kind, face.posture)} fill="none" strokeWidth={3} />
              {faceGroup(fig.x, fig.scale, face, rand)}
              {fig.kind === 'professor' ? (
                <path d={`M${r(fig.x + 20)} ${r(196 * fig.scale)}h${r(56 * fig.scale)}v${r(-10 * fig.scale)}h${r(-56 * fig.scale)}Z`} fill="none" strokeWidth={1} />
              ) : null}
              {fig.kind === 'dean' ? (
                <path d={`M${r(fig.x - 52)} ${r(232 * fig.scale)}h${r(104)}v${r(-76 * fig.scale)}h${r(-104)}Z`} fill="none" strokeWidth={1} />
              ) : null}
            </g>
          );
        })}
        {sceneProps(spec.scene, rand)}
      </svg>
    </span>
  );
}
