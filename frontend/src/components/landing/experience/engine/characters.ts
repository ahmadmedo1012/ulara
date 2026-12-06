/**
 * characters.ts — the character bible (the plan's §4.1 three figures).
 *
 * The student wanders and then masters; the professor carries the assessment
 * ledger; the dean keeps the institutional standards. Each has a role seat, a
 * track hue, a shader program and the atlas quadrant that draws its face.
 */
import type { CharacterKind } from './geometry';
import type { ExperienceRole } from './types';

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
}

export const CHARACTERS: Readonly<Record<CharacterKind, CharacterDefinition>> = {
  student: {
    kind: 'student',
    role: 'student',
    track: 'student',
    faceQuadrant: 0,
    labelAr: 'الطالب التائه ثم المتقِن',
    labelEn: 'The Wanderer Student',
    hullLineWidth: 0.005,
  },
  professor: {
    kind: 'professor',
    role: 'teacher',
    track: 'teacher',
    faceQuadrant: 2,
    labelAr: 'الأستاذ المرشد',
    labelEn: 'The Professor Mentor',
    hullLineWidth: 0.005,
  },
  dean: {
    kind: 'dean',
    role: 'institution',
    track: 'institution',
    faceQuadrant: 3,
    labelAr: 'العمادة والجودة',
    labelEn: 'The Dean Sentinel',
    hullLineWidth: 0.0035,
  },
} as const;

export const CHARACTER_LIST = Object.values(CHARACTERS);

export function characterForRole(role: ExperienceRole): CharacterDefinition {
  const found = CHARACTER_LIST.find((c) => c.role === role);
  return found ?? CHARACTERS.student;
}
