/**
 * r397 A-2 — the articulated character rig (engine/characters.ts).
 *
 * Faces are parametric engraved strokes that interpolate smoothly; limbs are
 * Bézier hulls solved from joint angles; secondary motion (verlet ink thread,
 * satchel papers, ledger shake) is procedural and reproducible from a seed.
 * The assertions prove the mechanics — smoothness, determinism, physical
 * consistency — never a rendered picture.
 */
import { describe, expect, it } from 'vitest';
import {
  blendExpressions,
  blendPoses,
  blinkFactor,
  breathOffset,
  CharacterRig,
  CHARACTERS,
  CHARACTER_LIST,
  characterForRole,
  eyeFollow,
  FACE_STATES,
  faceStrokes,
  hullsForJoints,
  ledgerSag,
  limbHull,
  lerpFaceMarks,
  POSES,
  SatchelPapers,
  solveSkeleton,
  VerletChain,
  type FaceMarks,
} from '../../src/components/landing/experience/engine/characters';

const ALL_KINDS = ['student', 'professor', 'dean'] as const;

/* ── 1. the bible keeps its rendering contract ─────────────────────── */
describe('character bible', () => {
  it('keeps role seats, atlas quadrants and rig profiles for the three figures', () => {
    expect(CHARACTER_LIST).toHaveLength(3);
    for (const kind of ALL_KINDS) {
      const def = CHARACTERS[kind];
      expect(def.kind).toBe(kind);
      expect(def.faceQuadrant).toBeGreaterThanOrEqual(0);
      expect(def.faceQuadrant).toBeLessThanOrEqual(3);
      expect(def.rig.spine).toBeGreaterThan(0);
      expect(def.rig.upperArm).toBeGreaterThan(0);
    }
    /* the wanderer carries papers and an ink thread; the professor the ledger */
    expect(CHARACTERS.student.rig.satchelPapers).toBeGreaterThan(0);
    expect(CHARACTERS.student.rig.threadSegments).toBeGreaterThan(0);
    expect(CHARACTERS.professor.rig.ledgerWeight).toBe(1);
    expect(CHARACTERS.professor.rig.satchelPapers).toBe(0);
    expect(characterForRole('teacher').kind).toBe('professor');
  });
});

/* ── 2. parametric engraved faces ──────────────────────────────────── */
describe('face marks', () => {
  it('every named state stays inside the mark bounds', () => {
    for (const kind of ALL_KINDS) {
      for (const [name, m] of Object.entries(FACE_STATES[kind])) {
        expect(m.browAngle, `${kind}.${name}.brow`).toBeGreaterThanOrEqual(-1);
        expect(m.browAngle, `${kind}.${name}.brow`).toBeLessThanOrEqual(1);
        expect(m.eyeOpenness, `${kind}.${name}.eye`).toBeGreaterThanOrEqual(0);
        expect(m.eyeOpenness, `${kind}.${name}.eye`).toBeLessThanOrEqual(1);
        expect(m.mouthCurve, `${kind}.${name}.mouth`).toBeGreaterThanOrEqual(-1);
        expect(m.mouthCurve, `${kind}.${name}.mouth`).toBeLessThanOrEqual(1);
        expect(m.cheekHatch, `${kind}.${name}.cheek`).toBeGreaterThanOrEqual(0);
        expect(m.cheekHatch, `${kind}.${name}.cheek`).toBeLessThanOrEqual(1);
      }
    }
    /* the brief's states exist verbatim */
    expect(Object.keys(FACE_STATES.student)).toEqual(
      expect.arrayContaining(['lost', 'overwhelmed', 'anxious', 'curious', 'focused', 'relieved', 'proud']),
    );
    expect(Object.keys(FACE_STATES.professor)).toEqual(
      expect.arrayContaining(['weary', 'searching', 'noticing', 'guiding', 'lighter', 'satisfied']),
    );
  });

  it('blends smoothly: endpoints exact, midpoints between, monotone in t', () => {
    const a = FACE_STATES.student.lost!;
    const b = FACE_STATES.student.proud!;
    expect(lerpFaceMarks(a, b, 0)).toEqual(a);
    expect(lerpFaceMarks(a, b, 1)).toEqual(b);
    const mid = lerpFaceMarks(a, b, 0.5);
    expect(mid.mouthCurve).toBeCloseTo((a.mouthCurve + b.mouthCurve) / 2);
    let prev = -Infinity;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const m = lerpFaceMarks(a, b, t);
      expect(m.mouthCurve).toBeGreaterThan(prev); // proud smiles more than lost
      prev = m.mouthCurve;
    }
    /* named blend equals the mark blend (smoothstep easing applied) */
    const blended = blendExpressions('student', 'lost', 'proud', 1);
    expect(blended).toEqual(b);
    expect(() => blendExpressions('student', 'lost', 'nope', 0.5)).toThrow(/unknown state/);
  });

  it('the engraved strokes follow the marks: closed eyes keep a lid line, hatching scales, the mouth curves', () => {
    const open = faceStrokes({ browAngle: 0, eyeOpenness: 1, mouthCurve: 0, cheekHatch: 0, headTilt: 0 });
    const closed = faceStrokes({ browAngle: 0, eyeOpenness: 0, mouthCurve: 0, cheekHatch: 0, headTilt: 0 });
    expect(open.eyes).toHaveLength(2);
    expect(closed.lids).toHaveLength(2); // a closed eye is drawn, never missing
    const aperture = (s: typeof open) => Math.max(...s.eyes[0]!.map((p) => p.y)) - Math.min(...s.eyes[0]!.map((p) => p.y));
    expect(aperture(open)).toBeGreaterThan(aperture(closed));

    const noHatch = faceStrokes({ browAngle: 0, eyeOpenness: 0.6, mouthCurve: 0, cheekHatch: 0, headTilt: 0 });
    const fullHatch = faceStrokes({ browAngle: 0, eyeOpenness: 0.6, mouthCurve: 0, cheekHatch: 1, headTilt: 0 });
    expect(noHatch.cheekHatch).toHaveLength(0);
    expect(fullHatch.cheekHatch).toHaveLength(10); // 5 per cheek

    const smile = faceStrokes({ browAngle: 0, eyeOpenness: 0.6, mouthCurve: 1, cheekHatch: 0, headTilt: 0 });
    const frown = faceStrokes({ browAngle: 0, eyeOpenness: 0.6, mouthCurve: -1, cheekHatch: 0, headTilt: 0 });
    const midY = (s: typeof smile) => s.mouth[Math.floor(s.mouth.length / 2)]!.y;
    expect(midY(smile)).toBeGreaterThan(midY(frown));

    const raised = faceStrokes({ browAngle: -1, eyeOpenness: 0.6, mouthCurve: 0, cheekHatch: 0, headTilt: 0 });
    const furrowed = faceStrokes({ browAngle: 1, eyeOpenness: 0.6, mouthCurve: 0, cheekHatch: 0, headTilt: 0 });
    expect(raised.brows[0]![0]!.y).toBeLessThan(furrowed.brows[0]![0]!.y);
  });
});

/* ── 3. cut-out skeleton ───────────────────────────────────────────── */
describe('cut-out rig', () => {
  it('keeps bone lengths across poses and bends hulls around real joints', () => {
    const profile = CHARACTERS.student.rig;
    for (const pose of Object.values(POSES.student)) {
      const j = solveSkeleton(pose, profile);
      expect(Math.hypot(j.elbowL.x - j.shoulderL.x, j.elbowL.y - j.shoulderL.y)).toBeCloseTo(profile.upperArm, 5);
      expect(Math.hypot(j.handL.x - j.elbowL.x, j.handL.y - j.elbowL.y)).toBeCloseTo(profile.forearm, 5);
      expect(Math.hypot(j.footR.x - j.kneeR.x, j.footR.y - j.kneeR.y)).toBeCloseTo(profile.shin, 5);
      /* feet stay near the ground line */
      expect(j.footL.y).toBeGreaterThanOrEqual(-0.02);
    }
    const hull = limbHull({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, 0.1, 0.05);
    expect(hull.corner).toEqual({ x: 1, y: 0 });
    const j = solveSkeleton(POSES.student.upright!, profile);
    const hulls = hullsForJoints(j);
    expect(hulls).toHaveLength(5); // 2 arms, 2 legs, spine-to-head
  });

  it('posture arc and pose blend interpolate without popping', () => {
    const arc = POSES.student;
    const a = arc.slumped!;
    const b = arc.upright!;
    expect(blendPoses(a, b, 0)).toEqual(a);
    expect(blendPoses(a, b, 1)).toEqual(b);
    const mid = blendPoses(a, b, 0.5);
    expect(mid.spine).toBeCloseTo((a.spine + b.spine) / 2);
    /* slumped leans further forward than upright — the story's arc */
    expect(a.spine).toBeGreaterThan(b.spine);
  });
});

/* ── 4. procedural secondary motion ────────────────────────────────── */
describe('secondary motion', () => {
  it('the verlet ink thread holds segment length and follows the pinned head', () => {
    const chain = new VerletChain(8, 0.045);
    chain.pin(0.3, 0.4);
    for (let i = 0; i < 60; i += 1) chain.step();
    const pts = chain.positions();
    expect(pts[0]).toEqual({ x: 0.3, y: 0.4 });
    for (let i = 1; i < pts.length; i += 1) {
      const d = Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
      expect(d).toBeCloseTo(0.045, 2);
    }
  });

  it('satchel papers are seeded: same seed identical, other seed different', () => {
    const run = (seed: number) => {
      const s = new SatchelPapers(6, seed);
      s.impulse(1);
      for (let i = 0; i < 30; i += 1) s.step();
      return JSON.stringify(s.particles());
    };
    expect(run(397)).toBe(run(397));
    expect(run(397)).not.toBe(run(398));
  });

  it('the ledger sags with weight, shakes and settles, and lightens to zero', () => {
    expect(ledgerSag(1, -1).sag).toBeCloseTo(0.12);
    expect(ledgerSag(0, -1).sag).toBe(0);
    expect(ledgerSag(0.5, -1).sag).toBeCloseTo(0.06);
    expect(ledgerSag(1, -1).shake).toBe(0);
    const peak = ledgerSag(1, Math.PI / 52, 1).shake; // first oscillation peak
    expect(Math.abs(peak)).toBeGreaterThan(0.01);
    expect(Math.abs(ledgerSag(1, 3, 1).shake)).toBeLessThan(0.001); // settled
  });

  it('blink and breath idles are bounded and blink periodically', () => {
    for (let t = 0; t < 40; t += 0.1) {
      const b = blinkFactor(t, 397);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(1);
    }
    /* there IS a blink in every ~4 s window (not a dead constant) */
    const sample = (from: number) =>
      Array.from({ length: 40 }, (_, i) => blinkFactor(from + i * 0.1, 397));
    expect(Math.min(...sample(0))).toBeLessThan(1);
    expect(Math.min(...sample(8))).toBeLessThan(1);
    for (let t = -2; t < 20; t += 0.7) {
      expect(Math.abs(breathOffset(t))).toBeLessThanOrEqual(1);
    }
  });

  it('eye-follow is subtle, clamped and directed at the cursor', () => {
    expect(eyeFollow(null, { x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
    const near = eyeFollow({ x: 0.01, y: 0 }, { x: 0, y: 0 });
    expect(near.x).toBeGreaterThan(0);
    const far = eyeFollow({ x: 5, y: 5 }, { x: 0, y: 0 });
    expect(Math.hypot(far.x, far.y)).toBeLessThanOrEqual(0.028);
    const back = eyeFollow({ x: -5, y: -5 }, { x: 0, y: 0 });
    expect(back.x).toBeLessThan(0);
    expect(back.y).toBeLessThan(0);
  });
});

/* ── 5. the rig facade is deterministic per (kind, seed) ───────────── */
describe('CharacterRig', () => {
  it('renders the three figures deterministically from a seed', () => {
    for (const kind of ALL_KINDS) {
      const input = {
        t: 1.2,
        cursor: { x: 0.4, y: 0.6 },
        blend: 1,
        expressionTo: Object.keys(FACE_STATES[kind])[0]!,
        poseTo: Object.keys(POSES[kind])[0]!,
      };
      const a = new CharacterRig(kind, 397).frame(input);
      const b = new CharacterRig(kind, 397).frame(input);
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
      expect(a.hulls).toHaveLength(5);
      expect(a.face.blink).toBeGreaterThanOrEqual(0);
      expect(a.face.blink).toBeLessThanOrEqual(1);
    }
  });

  it('props follow the bible: the wanderer trails ink and papers, the professor carries the ledger', () => {
    const student = new CharacterRig('student', 397).frame({ t: 1, cursor: { x: 0.4, y: 0.6 }, expressionTo: 'lost', poseTo: 'slumped' });
    expect(student.thread.length).toBe(CHARACTERS.student.rig.threadSegments);
    expect(student.papers.length).toBe(CHARACTERS.student.rig.satchelPapers);
    expect(student.ledger.sag).toBe(0);

    const professor = new CharacterRig('professor', 397).frame({ t: 1, expressionTo: 'weary', poseTo: 'stooped' });
    expect(professor.thread).toHaveLength(0);
    expect(professor.ledger.sag).toBeCloseTo(0.12);
    const lighter = new CharacterRig('professor', 397).frame({ t: 1, expressionTo: 'lighter', poseTo: 'lifted', lighten: 1 });
    expect(lighter.ledger.sag).toBe(0);

    /* blink modulates eye openness but never exceeds the mark itself */
    const f = student.face;
    const marks: FaceMarks = FACE_STATES.student.lost!;
    expect(f.eyeOpenness).toBeLessThanOrEqual(marks.eyeOpenness + 1e-9);
    expect(Math.hypot(f.gaze.x, f.gaze.y)).toBeLessThanOrEqual(0.028);
    expect(f.gaze.x).not.toBe(0); // the figure notices the pointer
  });
});
