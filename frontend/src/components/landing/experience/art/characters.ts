/**
 * characters.ts — the parametric character bible (B-lane, r397 «Two Desks»).
 *
 * The engine's `engine/characters.ts` fixes the census every other layer
 * must agree with: three kinds, their role seats and their atlas quadrants
 * (student 0, professor 2, dean 3). This module builds the FACE on top of
 * that census — an original, parametric engraved-stroke system, not a copy
 * of the atlas pixels. The atlas stays the WebGL2 texture; these parameters
 * drive the 2D engraved art (T0 twin, plates, error sheets) and interpolate
 * smoothly between expressions instead of swapping atlas quadrants.
 *
 * Face axes (all interpolable):
 *   browAngle   — inward slant of the brow strokes (negative = worried)
 *   browLift    — how high the brows sit (0 low … 1 raised)
 *   eyeOpen     — eye openness (0 closed … 1 wide open)
 *   mouthCurve  — mouth curve (-1 downturned … 1 smiling)
 *   cheekHatch  — cheek hatching density (0 … 1)
 *   headTilt    — head tilt in degrees (positive leans toward the reader)
 *
 * Line system: exactly three stroke widths — hairline, main, bold.
 * Colour is never stored here; renderers use the canon tokens at paint time.
 */
import { CHARACTERS } from '../engine/characters';
import type { CharacterKind } from '../engine/geometry';

export const LINE_WEIGHTS = [1, 2, 3] as const;
export type LineWeight = (typeof LINE_WEIGHTS)[number];

export interface FaceParams {
  readonly browAngleDeg: number;
  readonly browLift: number;
  readonly eyeOpen: number;
  readonly mouthCurve: number;
  readonly cheekHatch: number;
  readonly headTiltDeg: number;
}

export interface PropParams {
  /** escaping-paper particles around the satchel (student) */
  readonly paperCount: number;
  /** ledger weight: 1 heavy … 0 light (professor) */
  readonly ledgerWeight: number;
  /** desk-lamp glow: 0 off … 1 full (professor) */
  readonly lampGlow: number;
  /** framed standards plate visible (dean) */
  readonly standardsPlate: boolean;
  /** ink thread length recording the path (student) */
  readonly threadLength: number;
}

export interface CharacterState {
  readonly kind: CharacterKind;
  readonly state: string;
  /** atlas quadrant this state is cut from, kept from the engine census */
  readonly faceQuadrant: number;
  readonly face: FaceParams;
  readonly props: PropParams;
  /** posture on the arc 0 (slumped) … 1 (upright) */
  readonly posture: number;
  readonly lineWeight: LineWeight;
}

function state(
  kind: CharacterKind,
  name: string,
  face: FaceParams,
  props: PropParams,
  posture: number,
  lineWeight: LineWeight,
): CharacterState {
  return {
    kind,
    state: name,
    faceQuadrant: CHARACTERS[kind].faceQuadrant,
    face,
    props,
    posture,
    lineWeight,
  };
}

/** The student walked-then-mastered arc: slumped → searching → upright. */
export const POSTURE_ARC = [
  { t: 0, name: 'مثقلة', posture: 0 },
  { t: 0.5, name: 'باحثة', posture: 0.5 },
  { t: 1, name: 'منتصبة', posture: 1 },
] as const;

export const STUDENT_STATES: readonly CharacterState[] = [
  state(
    'student',
    'lost',
    { browAngleDeg: -12, browLift: 0.5, eyeOpen: 0.35, mouthCurve: -0.3, cheekHatch: 0.6, headTiltDeg: -6 },
    { paperCount: 4, ledgerWeight: 0, lampGlow: 0, standardsPlate: false, threadLength: 0.2 },
    0.1,
    2,
  ),
  state(
    'student',
    'overwhelmed',
    { browAngleDeg: -18, browLift: 0.3, eyeOpen: 0.2, mouthCurve: -0.5, cheekHatch: 0.8, headTiltDeg: -9 },
    { paperCount: 5, ledgerWeight: 0, lampGlow: 0, standardsPlate: false, threadLength: 0.1 },
    0.05,
    3,
  ),
  state(
    'student',
    'anxious',
    { browAngleDeg: -15, browLift: 0.8, eyeOpen: 0.9, mouthCurve: -0.2, cheekHatch: 0.5, headTiltDeg: 5 },
    { paperCount: 3, ledgerWeight: 0, lampGlow: 0, standardsPlate: false, threadLength: 0.35 },
    0.2,
    2,
  ),
  state(
    'student',
    'curious',
    { browAngleDeg: -4, browLift: 0.6, eyeOpen: 0.75, mouthCurve: 0.1, cheekHatch: 0.4, headTiltDeg: 8 },
    { paperCount: 2, ledgerWeight: 0, lampGlow: 0, standardsPlate: false, threadLength: 0.5 },
    0.45,
    1,
  ),
  state(
    'student',
    'focused',
    { browAngleDeg: 0, browLift: 0.4, eyeOpen: 1, mouthCurve: 0, cheekHatch: 0.3, headTiltDeg: 0 },
    { paperCount: 1, ledgerWeight: 0, lampGlow: 0, standardsPlate: false, threadLength: 0.7 },
    0.7,
    1,
  ),
  state(
    'student',
    'relieved',
    { browAngleDeg: -2, browLift: 0.3, eyeOpen: 0.55, mouthCurve: 0.6, cheekHatch: 0.2, headTiltDeg: -3 },
    { paperCount: 0, ledgerWeight: 0, lampGlow: 0, standardsPlate: false, threadLength: 0.85 },
    0.85,
    1,
  ),
  state(
    'student',
    'proud',
    { browAngleDeg: 4, browLift: 0.2, eyeOpen: 0.7, mouthCurve: 0.9, cheekHatch: 0.15, headTiltDeg: 2 },
    { paperCount: 0, ledgerWeight: 0, lampGlow: 0, standardsPlate: false, threadLength: 1 },
    1,
    1,
  ),
];

export const PROFESSOR_STATES: readonly CharacterState[] = [
  state(
    'professor',
    'weary',
    { browAngleDeg: -10, browLift: 0.2, eyeOpen: 0.3, mouthCurve: -0.4, cheekHatch: 0.7, headTiltDeg: -5 },
    { paperCount: 0, ledgerWeight: 1, lampGlow: 0.2, standardsPlate: false, threadLength: 0 },
    0.2,
    3,
  ),
  state(
    'professor',
    'searching',
    { browAngleDeg: -8, browLift: 0.45, eyeOpen: 0.6, mouthCurve: -0.15, cheekHatch: 0.5, headTiltDeg: 3 },
    { paperCount: 0, ledgerWeight: 0.85, lampGlow: 0.35, standardsPlate: false, threadLength: 0 },
    0.35,
    2,
  ),
  state(
    'professor',
    'noticing',
    { browAngleDeg: -3, browLift: 0.55, eyeOpen: 0.8, mouthCurve: 0.1, cheekHatch: 0.4, headTiltDeg: 4 },
    { paperCount: 0, ledgerWeight: 0.7, lampGlow: 0.5, standardsPlate: false, threadLength: 0 },
    0.5,
    1,
  ),
  state(
    'professor',
    'guiding',
    { browAngleDeg: 0, browLift: 0.4, eyeOpen: 0.85, mouthCurve: 0.3, cheekHatch: 0.3, headTiltDeg: 2 },
    { paperCount: 0, ledgerWeight: 0.45, lampGlow: 0.7, standardsPlate: false, threadLength: 0 },
    0.65,
    1,
  ),
  state(
    'professor',
    'lighter',
    { browAngleDeg: 2, browLift: 0.3, eyeOpen: 0.75, mouthCurve: 0.55, cheekHatch: 0.2, headTiltDeg: -2 },
    { paperCount: 0, ledgerWeight: 0.25, lampGlow: 0.9, standardsPlate: false, threadLength: 0 },
    0.8,
    1,
  ),
  state(
    'professor',
    'satisfied',
    { browAngleDeg: 3, browLift: 0.25, eyeOpen: 0.65, mouthCurve: 0.75, cheekHatch: 0.15, headTiltDeg: 0 },
    { paperCount: 0, ledgerWeight: 0.1, lampGlow: 1, standardsPlate: false, threadLength: 0 },
    0.9,
    1,
  ),
];

export const DEAN_STATES: readonly CharacterState[] = [
  state(
    'dean',
    'calm',
    { browAngleDeg: 0, browLift: 0.35, eyeOpen: 0.6, mouthCurve: 0.15, cheekHatch: 0.25, headTiltDeg: 0 },
    { paperCount: 0, ledgerWeight: 0, lampGlow: 0, standardsPlate: true, threadLength: 0 },
    1,
    2,
  ),
  state(
    'dean',
    'watchful',
    { browAngleDeg: -2, browLift: 0.45, eyeOpen: 0.8, mouthCurve: 0, cheekHatch: 0.3, headTiltDeg: 0 },
    { paperCount: 0, ledgerWeight: 0, lampGlow: 0, standardsPlate: true, threadLength: 0 },
    1,
    2,
  ),
];

export const STATES_BY_KIND: Readonly<Record<CharacterKind, readonly CharacterState[]>> = {
  student: STUDENT_STATES,
  professor: PROFESSOR_STATES,
  dean: DEAN_STATES,
};

export function stateFor(kind: CharacterKind, name: string): CharacterState {
  const found = STATES_BY_KIND[kind].find((s) => s.state === name);
  if (!found) throw new Error(`characters: state ${name} unknown for ${kind}`);
  return found;
}

/** Smooth parametric interpolation — expressions pass through each other. */
export function interpolateFace(a: FaceParams, b: FaceParams, t: number): FaceParams {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const k = t;
  const mix = (x: number, y: number) => x + (y - x) * k;
  return {
    browAngleDeg: mix(a.browAngleDeg, b.browAngleDeg),
    browLift: mix(a.browLift, b.browLift),
    eyeOpen: mix(a.eyeOpen, b.eyeOpen),
    mouthCurve: mix(a.mouthCurve, b.mouthCurve),
    cheekHatch: mix(a.cheekHatch, b.cheekHatch),
    headTiltDeg: mix(a.headTiltDeg, b.headTiltDeg),
  };
}
