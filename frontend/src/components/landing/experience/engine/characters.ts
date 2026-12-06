/**
 * characters.ts — the character bible and the articulated cut-out rig.
 *
 * The student wanders and then masters; the professor carries the assessment
 * ledger; the dean keeps the institutional standards. Each has a role seat, a
 * track hue, a shader program and the atlas quadrant that draws its face —
 * plus, here, the parametric engraved face marks, the 2D cut-out skeleton and
 * the procedural secondary motion the story animates with.
 *
 * Everything is procedural and reproducible from a seed: no atlas swap, no
 * keyframe assets, no external model. Faces are engraved STROKES driven by
 * five labelled parameters (brow angle, eye openness, mouth curve, cheek
 * hatching, head tilt) that interpolate smoothly, so expressions blend
 * instead of popping. Limbs are Bézier hulls solved from joint angles by
 * forward kinematics. Secondary motion is simulated: a verlet ink thread,
 * seeded satchel-paper particles and a damped ledger shake.
 *
 * Design rules (culturally respectful, universal): modest silhouettes, no
 * stereotypes, no caricature — the acting lives in brow/lid/mouth strokes
 * and posture, not in costume clichés.
 */
import { mulberry32 } from './prng';
import type { CharacterKind } from './geometry';
import type { ExperienceRole, Point2D } from './types';

export interface CharacterDefinition {
  readonly kind: CharacterKind;
  readonly role: ExperienceRole;
  /** the learning track whose hue lights the figure after the choice */
  readonly track: 'student' | 'teacher' | 'institution';
  /** 0..3 — the four quadrants of tex_atlas_faces */
  readonly faceQuadrant: 0 | 1 | 2 | 3;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly hullLineWidth: number;
  /** rig profile — proportions and secondary-motion props */
  readonly rig: RigProfile;
}

export interface RigProfile {
  /** unit-space bone lengths (body height ≈ 1) */
  readonly spine: number;
  readonly head: number;
  readonly upperArm: number;
  readonly forearm: number;
  readonly thigh: number;
  readonly shin: number;
  /** verlet ink-thread segments trailing from the pen (0 = none) */
  readonly threadSegments: number;
  /** loose papers escaping the satchel (0 = none) */
  readonly satchelPapers: number;
  /** 0..1 — how heavy the carried ledger starts (professor) */
  readonly ledgerWeight: number;
}

export const CHARACTERS: Readonly<Record<CharacterKind, CharacterDefinition>> = {
  student: {
    kind: 'student',
    role: 'student',
    track: 'student',
    faceQuadrant: 0,
    labelAr: 'الطالب التائه ثم المتقِن',
    labelEn: 'The Wanderer Student',
    hullLineWidth: 0.0065,
    rig: {
      spine: 0.21,
      head: 0.17,
      upperArm: 0.18,
      forearm: 0.17,
      thigh: 0.24,
      shin: 0.23,
      threadSegments: 10,
      satchelPapers: 8,
      ledgerWeight: 0,
    },
  },
  professor: {
    kind: 'professor',
    role: 'teacher',
    track: 'teacher',
    faceQuadrant: 2,
    labelAr: 'الأستاذ المرشد',
    labelEn: 'The Professor Mentor',
    hullLineWidth: 0.0065,
    rig: {
      spine: 0.22,
      head: 0.17,
      upperArm: 0.19,
      forearm: 0.18,
      thigh: 0.25,
      shin: 0.24,
      threadSegments: 0,
      satchelPapers: 0,
      ledgerWeight: 1,
    },
  },
  dean: {
    kind: 'dean',
    role: 'institution',
    track: 'institution',
    faceQuadrant: 3,
    labelAr: 'العمادة والجودة',
    labelEn: 'The Dean Sentinel',
    hullLineWidth: 0.0045,
    rig: {
      spine: 0.21,
      head: 0.17,
      upperArm: 0.18,
      forearm: 0.17,
      thigh: 0.24,
      shin: 0.23,
      threadSegments: 3,
      satchelPapers: 0,
      ledgerWeight: 0,
    },
  },
} as const;

export const CHARACTER_LIST = Object.values(CHARACTERS);

export function characterForRole(role: ExperienceRole): CharacterDefinition {
  const found = CHARACTER_LIST.find((c) => c.role === role);
  return found ?? CHARACTERS.student;
}

/* ── 1. parametric engraved face marks ─────────────────────────────── */

/**
 * The five labelled engraving parameters. Every expression is a point in
 * this space; blending two expressions is interpolation in it, so faces
 * never pop between atlas states.
 */
export interface FaceMarks {
  /** −1 raised/soft … +1 furrowed */
  readonly browAngle: number;
  /** 0 closed … 1 wide */
  readonly eyeOpenness: number;
  /** −1 frown … +1 smile */
  readonly mouthCurve: number;
  /** 0 none … 1 dense (flush / exhaustion hatching) */
  readonly cheekHatch: number;
  /** −1 tilted one way … +1 the other */
  readonly headTilt: number;
}

function marks(
  browAngle: number,
  eyeOpenness: number,
  mouthCurve: number,
  cheekHatch: number,
  headTilt: number,
): FaceMarks {
  return { browAngle, eyeOpenness, mouthCurve, cheekHatch, headTilt };
}

/** the story's named states (brief §5.2) — original acting, no clichés */
export const FACE_STATES: Readonly<Record<CharacterKind, Readonly<Record<string, FaceMarks>>>> = {
  student: {
    lost: marks(0.2, 0.55, -0.25, 0.25, -0.12),
    overwhelmed: marks(0.75, 0.85, -0.55, 0.7, 0.18),
    anxious: marks(0.55, 0.7, -0.4, 0.55, 0.08),
    curious: marks(-0.55, 0.95, 0.15, 0.1, -0.2),
    focused: marks(0.35, 0.75, 0.05, 0.15, 0.05),
    relieved: marks(-0.35, 0.6, 0.5, 0.2, -0.05),
    proud: marks(-0.2, 0.8, 0.7, 0.3, -0.1),
  },
  professor: {
    weary: marks(0.45, 0.4, -0.3, 0.6, 0.15),
    searching: marks(-0.3, 0.85, -0.1, 0.25, -0.15),
    noticing: marks(-0.15, 0.95, 0.05, 0.15, -0.05),
    guiding: marks(-0.4, 0.75, 0.35, 0.15, 0.05),
    lighter: marks(-0.35, 0.65, 0.55, 0.2, -0.08),
    satisfied: marks(-0.25, 0.7, 0.65, 0.25, -0.05),
  },
  dean: {
    calm: marks(-0.2, 0.65, 0.2, 0.1, 0),
    resolved: marks(0.1, 0.8, 0.35, 0.15, 0),
  },
};

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/** linear blend of two mark sets (bounds-held, endpoints exact) */
export function lerpFaceMarks(a: FaceMarks, b: FaceMarks, t: number): FaceMarks {
  const k = clamp(t, 0, 1);
  if (k === 0) return a;
  if (k === 1) return b;
  return {
    browAngle: clamp(a.browAngle + (b.browAngle - a.browAngle) * k, -1, 1),
    eyeOpenness: clamp(a.eyeOpenness + (b.eyeOpenness - a.eyeOpenness) * k, 0, 1),
    mouthCurve: clamp(a.mouthCurve + (b.mouthCurve - a.mouthCurve) * k, -1, 1),
    cheekHatch: clamp(a.cheekHatch + (b.cheekHatch - a.cheekHatch) * k, 0, 1),
    headTilt: clamp(a.headTilt + (b.headTilt - a.headTilt) * k, -1, 1),
  };
}

/** smooth (smoothstep-eased) overlap between two named states */
export function blendExpressions(
  kind: CharacterKind,
  from: string | FaceMarks,
  to: string | FaceMarks,
  t: number,
): FaceMarks {
  const table = FACE_STATES[kind];
  const a = typeof from === 'string' ? table[from] : from;
  const b = typeof to === 'string' ? table[to] : to;
  if (!a || !b) throw new Error(`blendExpressions: unknown state for ${kind}`);
  return lerpFaceMarks(a, b, smoothstep(t));
}

/** engraved face strokes in unit face space (centre = 0,0; width ≈ 1) */
export interface FaceStrokes {
  readonly brows: readonly (readonly Point2D[])[];
  readonly eyes: readonly (readonly Point2D[])[];
  readonly lids: readonly (readonly Point2D[])[];
  readonly mouth: readonly Point2D[];
  readonly cheekHatch: readonly (readonly Point2D[])[];
}

function polyline(points: Array<[number, number]>): Point2D[] {
  return points.map(([x, y]) => ({ x, y }));
}

function sampleCurve(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  steps: number,
): Point2D[] {
  const out: Point2D[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    out.push({
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    });
  }
  return out;
}

/**
 * Draw the face as engraved strokes. The same stroke set re-renders at any
 * mark values, so two expression states share geometry continuity — the
 * marks move stroke anchors, they never swap whole drawings.
 */
export function faceStrokes(m: FaceMarks): FaceStrokes {
  const browLift = m.browAngle * 0.09;
  const browTilt = m.browAngle * 0.07;
  const eyeOpen = clamp(m.eyeOpenness, 0, 1);
  const lidAmp = 0.055 * eyeOpen;
  const smile = m.mouthCurve * 0.11;

  const brows: Point2D[][] = [];
  const eyes: Point2D[][] = [];
  const lids: Point2D[][] = [];
  for (const side of [-1, 1]) {
    const x0 = side * 0.34;
    const x1 = side * 0.12;
    brows.push(
      polyline([
        [x0, 0.2 + browLift + browTilt],
        [side * 0.23, 0.235 + browLift],
        [x1, 0.205 + browLift - browTilt],
      ]),
    );
    // the eye aperture: upper lid arc rises with openness; at 0 the lid
    // line alone remains (a closed, resting eye — never a missing eye)
    const inner = side * 0.11;
    const outer = side * 0.31;
    eyes.push(
      sampleCurve(
        { x: inner, y: 0.06 },
        { x: side * 0.21, y: 0.06 + lidAmp },
        { x: outer, y: 0.055 },
        6,
      ),
    );
    lids.push(
      polyline([
        [inner, 0.055],
        [side * 0.21, 0.028],
        [outer, 0.05],
      ]),
    );
  }

  const mouth = sampleCurve(
    { x: -0.15, y: -0.17 - smile * 0.35 },
    { x: 0, y: -0.17 + smile },
    { x: 0.15, y: -0.17 - smile * 0.35 },
    8,
  );

  const cheekHatch: Point2D[][] = [];
  const hatchCount = Math.round(clamp(m.cheekHatch, 0, 1) * 5);
  for (let i = 0; i < hatchCount; i += 1) {
    for (const side of [-1, 1]) {
      const y = -0.04 - i * 0.032;
      const x = side * (0.24 + i * 0.012);
      cheekHatch.push(
        polyline([
          [x, y],
          [x + side * 0.065, y - 0.035],
        ]),
      );
    }
  }

  return { brows, eyes, lids, mouth, cheekHatch };
}

/* ── 2. cut-out skeleton: joint angles → Bézier hulls ──────────────── */

export interface JointAngles {
  /** torso lean (radians, + leans forward) */
  readonly spine: number;
  readonly headTilt: number;
  readonly armLeft: readonly [number, number];
  readonly armRight: readonly [number, number];
  readonly legLeft: readonly [number, number];
  readonly legRight: readonly [number, number];
}

export interface RigJoints {
  readonly pelvis: Point2D;
  readonly chest: Point2D;
  readonly head: Point2D;
  readonly shoulderL: Point2D;
  readonly elbowL: Point2D;
  readonly handL: Point2D;
  readonly shoulderR: Point2D;
  readonly elbowR: Point2D;
  readonly handR: Point2D;
  readonly hipL: Point2D;
  readonly kneeL: Point2D;
  readonly footL: Point2D;
  readonly hipR: Point2D;
  readonly kneeR: Point2D;
  readonly footR: Point2D;
}

/** one limb outline: a cubic through the joint, with the joint corner kept */
export interface BezierHull {
  readonly start: Point2D;
  readonly c1: Point2D;
  readonly c2: Point2D;
  readonly end: Point2D;
  /** the middle joint this hull bends around (the cut-out “corner”) */
  readonly corner: Point2D;
  readonly widthStart: number;
  readonly widthEnd: number;
}

function rotate(origin: Point2D, angle: number, length: number): Point2D {
  return {
    x: origin.x + Math.sin(angle) * length,
    y: origin.y + Math.cos(angle) * length,
  };
}

function offset(p: Point2D, dx: number, dy: number): Point2D {
  return { x: p.x + dx, y: p.y + dy };
}

/**
 * Forward kinematics in unit space (feet at y = 0, body height ≈ 1).
 * Angles are relative to the parent bone; the spine leans the whole
 * upper body over the pelvis.
 */
export function solveSkeleton(pose: JointAngles, profile: RigProfile): RigJoints {
  const pelvis = { x: 0, y: profile.thigh + profile.shin };
  const chest = offset(rotate(pelvis, pose.spine, profile.spine), 0, 0);
  const head = offset(rotate(chest, pose.spine + pose.headTilt, profile.head), 0, 0);
  const shoulderL = offset(chest, -0.11, 0.02);
  const shoulderR = offset(chest, 0.11, 0.02);

  const arm = (root: Point2D, angles: readonly [number, number], lean: number) => {
    const elbow = rotate(root, lean + angles[0], profile.upperArm);
    const hand = rotate(elbow, lean + angles[0] + angles[1], profile.forearm);
    return { elbow, hand };
  };
  const armL = arm(shoulderL, pose.armLeft, pose.spine);
  const armR = arm(shoulderR, pose.armRight, pose.spine);

  const hipL = offset(pelvis, -0.07, 0);
  const hipR = offset(pelvis, 0.07, 0);
  const leg = (root: Point2D, angles: readonly [number, number]) => {
    const knee = rotate(root, angles[0], profile.thigh);
    const foot = rotate(knee, angles[0] + angles[1], profile.shin);
    return { knee, foot };
  };
  const legL = leg(hipL, pose.legLeft);
  const legR = leg(hipR, pose.legRight);

  return {
    pelvis,
    chest,
    head,
    shoulderL,
    elbowL: armL.elbow,
    handL: armL.hand,
    shoulderR,
    elbowR: armR.elbow,
    handR: armR.hand,
    hipL,
    kneeL: legL.knee,
    footL: legL.foot,
    hipR,
    kneeR: legR.knee,
    footR: legR.foot,
  };
}

/** a limb segment as a Bézier hull bent around its middle joint */
export function limbHull(
  root: Point2D,
  joint: Point2D,
  end: Point2D,
  widthStart: number,
  widthEnd: number,
): BezierHull {
  return {
    start: root,
    c1: { x: root.x + (joint.x - root.x) * 0.55, y: root.y + (joint.y - root.y) * 0.55 },
    c2: { x: joint.x + (end.x - joint.x) * 0.45, y: joint.y + (end.y - joint.y) * 0.45 },
    end,
    corner: joint,
    widthStart,
    widthEnd,
  };
}

export function hullsForJoints(
  joints: RigJoints,
  kind: CharacterKind = 'student',
): readonly BezierHull[] {
  const widths: Record<'arm' | 'leg' | 'torso', readonly [number, number]> =
    kind === 'professor'
      ? { arm: [0.058, 0.04], leg: [0.07, 0.046], torso: [0.125, 0.078] }
      : kind === 'dean'
        ? { arm: [0.052, 0.036], leg: [0.068, 0.044], torso: [0.14, 0.086] }
        : { arm: [0.05, 0.034], leg: [0.066, 0.043], torso: [0.11, 0.07] };
  return [
    limbHull(joints.shoulderL, joints.elbowL, joints.handL, widths.arm[0], widths.arm[1]),
    limbHull(joints.shoulderR, joints.elbowR, joints.handR, widths.arm[0], widths.arm[1]),
    limbHull(joints.hipL, joints.kneeL, joints.footL, widths.leg[0], widths.leg[1]),
    limbHull(joints.hipR, joints.kneeR, joints.footR, widths.leg[0], widths.leg[1]),
    limbHull(joints.pelvis, joints.chest, joints.head, widths.torso[0], widths.torso[1]),
  ];
}

/** the story's posture arc (brief §5.2) — acting through the spine */
export const POSES: Readonly<Record<CharacterKind, Readonly<Record<string, JointAngles>>>> = {
  student: {
    /* slumped → searching → upright */
    slumped: {
      spine: 0.38,
      headTilt: 0.3,
      armLeft: [0.24, 0.2],
      armRight: [0.2, 0.16],
      legLeft: [0.06, -0.08],
      legRight: [-0.05, -0.1],
    },
    searching: {
      spine: 0.1,
      headTilt: -0.18,
      armLeft: [0.12, 0.18],
      armRight: [-0.55, 0.65],
      legLeft: [0.1, -0.12],
      legRight: [-0.12, -0.14],
    },
    upright: {
      spine: -0.05,
      headTilt: -0.05,
      armLeft: [0.08, 0.06],
      armRight: [0.1, 0.14],
      legLeft: [0.03, -0.05],
      legRight: [-0.03, -0.05],
    },
  },
  professor: {
    /* slightly stooped, one arm carrying the ledger */
    stooped: {
      spine: 0.28,
      headTilt: 0.17,
      armLeft: [0.55, 0.95],
      armRight: [0.16, 0.14],
      legLeft: [0.05, -0.08],
      legRight: [-0.05, -0.09],
    },
    lifted: {
      spine: 0.04,
      headTilt: -0.06,
      armLeft: [0.35, 0.7],
      armRight: [-0.35, 0.5],
      legLeft: [0.03, -0.05],
      legRight: [-0.03, -0.05],
    },
  },
  dean: {
    /* calm, upright; one beat presents the standards plate */
    upright: {
      spine: -0.02,
      headTilt: 0,
      armLeft: [0.1, 0.08],
      armRight: [0.1, 0.08],
      legLeft: [0.02, -0.04],
      legRight: [-0.02, -0.04],
    },
    presenting: {
      spine: -0.04,
      headTilt: -0.04,
      armLeft: [-0.24, 0.42],
      armRight: [0.14, 0.08],
      legLeft: [0.02, -0.04],
      legRight: [-0.02, -0.04],
    },
  },
};

/** smooth pose blend — the cut-out interpolates joint angles, no popping */
export function blendPoses(a: JointAngles, b: JointAngles, t: number): JointAngles {
  const k = smoothstep(t);
  if (k === 0) return a;
  if (k === 1) return b;
  const lerp2 = (u: readonly [number, number], v: readonly [number, number]): [number, number] => [
    u[0] + (v[0] - u[0]) * k,
    u[1] + (v[1] - u[1]) * k,
  ];
  return {
    spine: a.spine + (b.spine - a.spine) * k,
    headTilt: a.headTilt + (b.headTilt - a.headTilt) * k,
    armLeft: lerp2(a.armLeft, b.armLeft),
    armRight: lerp2(a.armRight, b.armRight),
    legLeft: lerp2(a.legLeft, b.legLeft),
    legRight: lerp2(a.legRight, b.legRight),
  };
}

/* ── 3. procedural secondary motion ────────────────────────────────── */

/** verlet chain — the ink thread trailing from the student's pen */
export class VerletChain {
  private pts: Point2D[];
  private prev: Point2D[];
  private readonly seg: number;
  private readonly gravity: number;
  private readonly damping: number;

  constructor(segments: number, segLength: number, opts: { gravity?: number; damping?: number } = {}) {
    this.seg = segLength;
    this.gravity = opts.gravity ?? -0.0012;
    this.damping = opts.damping ?? 0.985;
    this.pts = Array.from({ length: segments }, (_, i) => ({ x: 0, y: -i * segLength }));
    this.prev = this.pts.map((p) => ({ ...p }));
  }

  /** pin the head (index 0) to the pen; the tail follows with inertia */
  pin(x: number, y: number): void {
    this.pts[0] = { x, y };
  }

  step(): void {
    for (let i = 1; i < this.pts.length; i += 1) {
      const p = this.pts[i]!;
      const prev = this.prev[i]!;
      const vx = (p.x - prev.x) * this.damping;
      const vy = (p.y - prev.y) * this.damping;
      this.prev[i] = { x: p.x, y: p.y };
      this.pts[i] = { x: p.x + vx, y: p.y + vy + this.gravity };
    }
    /* distance constraints, two relaxation passes */
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 1; i < this.pts.length; i += 1) {
        const a = this.pts[i - 1]!;
        const b = this.pts[i]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1e-6;
        const diff = (dist - this.seg) / dist;
        this.pts[i] = { x: b.x - dx * diff, y: b.y - dy * diff };
      }
    }
  }

  positions(): readonly Point2D[] {
    return this.pts;
  }
}

export interface PaperParticle {
  readonly x: number;
  readonly y: number;
  readonly rot: number;
  readonly scale: number;
  /** 0..1 — fades as the paper leaves the scene */
  readonly life: number;
}

/** seeded satchel-paper particles — reproducible from the run's seed */
export class SatchelPapers {
  private readonly rand: () => number;
  private readonly papers: Array<{ x: number; y: number; vx: number; vy: number; rot: number; vr: number; scale: number; life: number }>;

  constructor(count: number, seed: number) {
    this.rand = mulberry32(seed >>> 0);
    this.papers = Array.from({ length: count }, () => ({
      x: (this.rand() - 0.5) * 0.12,
      y: 0.45 + this.rand() * 0.12,
      vx: 0,
      vy: 0,
      rot: this.rand() * Math.PI,
      vr: 0,
      scale: 0.05 + this.rand() * 0.05,
      life: 1,
    }));
  }

  /** a movement impulse shakes loose papers free */
  impulse(strength: number): void {
    for (const p of this.papers) {
      if (p.life <= 0) continue;
      p.vx += (this.rand() - 0.5) * strength * 0.02;
      p.vy += this.rand() * strength * 0.012;
      p.vr += (this.rand() - 0.5) * strength * 0.12;
    }
  }

  step(): void {
    for (const p of this.papers) {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.vy -= 0.0004;
      p.vx *= 0.99;
      p.vy *= 0.99;
      p.vr *= 0.985;
      if (p.x > 0.6 || p.x < -0.6 || p.y < 0 || p.y > 1.1) p.life = 0;
    }
  }

  particles(): readonly PaperParticle[] {
    return this.papers.map((p) => ({ x: p.x, y: p.y, rot: p.rot, scale: p.scale, life: p.life }));
  }
}

/**
 * The carried ledger: heavy at first, visibly lighter as hardships resolve
 * (weight 1 → 0), with a damped shake when the professor moves.
 */
export function ledgerSag(weight: number, tSinceShake: number, shakeStrength = 0): { sag: number; shake: number } {
  const sag = clamp(weight, 0, 1) * 0.12;
  const shake =
    tSinceShake < 0
      ? 0
      : Math.exp(-tSinceShake * 6) * Math.sin(tSinceShake * 26) * clamp(shakeStrength, 0, 1) * 0.05;
  return { sag, shake };
}

/* ── 4. idles: blink / breath / eye-follow ─────────────────────────── */

function hash01(seed: number, n: number): number {
  let h = (seed * 374761393 + n * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** periodic blink: one soft blink per ~4 s window at a seeded offset */
export function blinkFactor(t: number, seed: number): number {
  if (t < 0) return 1;
  const windowIndex = Math.floor(t / 4);
  const at = 0.4 + hash01(seed, windowIndex) * 3.2;
  const phase = t - windowIndex * 4 - at;
  const duration = 0.14;
  if (phase < 0 || phase > duration) return 1;
  return 1 - Math.sin((phase / duration) * Math.PI);
}

/** breath idle: a slow ±1 sine for chest rise / spine sway */
export function breathOffset(t: number, seed = 0): number {
  return Math.sin((t / 3.8) * Math.PI * 2 + hash01(seed, 7) * Math.PI * 2);
}

/** subtle eye-follow toward the pointer, clamped and eased */
export function eyeFollow(cursor: Point2D | null, face: Point2D, max = 0.028): Point2D {
  if (!cursor) return { x: 0, y: 0 };
  const dx = cursor.x - face.x;
  const dy = cursor.y - face.y;
  const dist = Math.hypot(dx, dy) || 1;
  const reach = Math.min(max, dist * 0.35);
  return { x: (dx / dist) * reach, y: (dy / dist) * reach };
}

/* ── 5. the rig facade ─────────────────────────────────────────────── */

export interface RigFrameInput {
  readonly t: number;
  /** live pointer in unit space (eye-follow), or null at rest */
  readonly cursor?: Point2D | null;
  /** 0..1 blend from the previous expression/pose to the current one */
  readonly blend?: number;
  readonly expressionFrom?: string;
  readonly expressionTo?: string;
  readonly poseFrom?: string;
  readonly poseTo?: string;
  /** movement impulse for the secondary motion (0..1) */
  readonly impulse?: number;
  /** 0..1 — hardships resolved: the carried ledger visibly lightens */
  readonly lighten?: number;
}

export interface RigFrame {
  readonly face: FaceMarks & { blink: number; gaze: Point2D };
  readonly joints: RigJoints;
  readonly hulls: readonly BezierHull[];
  readonly thread: readonly Point2D[];
  readonly papers: readonly PaperParticle[];
  readonly ledger: { sag: number; shake: number };
}

/**
 * One character, fully procedural: deterministic from (kind, seed), with
 * stateful secondary motion stepped per frame.
 */
export class CharacterRig {
  private readonly def: CharacterDefinition;
  private readonly seed: number;
  private readonly thread: VerletChain | null;
  private readonly papers: SatchelPapers | null;
  private lastShakeT = -1;
  private lastImpulse = 0;

  constructor(kind: CharacterKind, seed = 397) {
    this.def = CHARACTERS[kind];
    this.seed = seed;
    this.thread =
      this.def.rig.threadSegments > 0
        ? new VerletChain(this.def.rig.threadSegments, 0.045)
        : null;
    this.papers =
      this.def.rig.satchelPapers > 0
        ? new SatchelPapers(this.def.rig.satchelPapers, seed ^ 0x9e3779b9)
        : null;
  }

  frame(input: RigFrameInput): RigFrame {
    const states = FACE_STATES[this.def.kind];
    const poses = POSES[this.def.kind];
    const from = input.expressionFrom ?? input.expressionTo ?? 'calm';
    const to = input.expressionTo ?? from;
    const face =
      from in states && to in states
        ? blendExpressions(this.def.kind, from, to, input.blend ?? 1)
        : (states.calm ?? Object.values(states)[0]!);
    const poseFrom = input.poseFrom ?? input.poseTo ?? Object.keys(poses)[0]!;
    const poseTo = input.poseTo ?? poseFrom;
    const pose = blendPoses(poses[poseFrom] ?? Object.values(poses)[0]!, poses[poseTo] ?? Object.values(poses)[0]!, input.blend ?? 1);

    const blink = blinkFactor(input.t, this.seed);
    const breath = breathOffset(input.t, this.seed) * 0.012;
    const joints = solveSkeleton(
      { ...pose, spine: pose.spine + breath },
      this.def.rig,
    );

    /* secondary motion: the impulse shakes papers and the ledger */
    const impulse = clamp(input.impulse ?? 0, 0, 1);
    if (impulse > 0.01 && impulse >= this.lastImpulse) {
      this.papers?.impulse(impulse);
      this.lastShakeT = input.t;
    }
    this.lastImpulse = impulse;
    this.papers?.step();
    if (this.thread) {
      this.thread.pin(joints.handR.x, joints.handR.y);
      this.thread.step();
    }

    return {
      face: {
        ...face,
        eyeOpenness: face.eyeOpenness * blink,
        blink,
        gaze: eyeFollow(input.cursor ?? null, joints.head),
      },
      joints,
      hulls: hullsForJoints(joints, this.def.kind),
      thread: this.thread ? this.thread.positions() : [],
      papers: this.papers ? this.papers.particles() : [],
      ledger: ledgerSag(
        this.def.rig.ledgerWeight * (1 - clamp(input.lighten ?? 0, 0, 1)),
        input.t - this.lastShakeT,
        this.lastImpulse,
      ),
    };
  }
}
