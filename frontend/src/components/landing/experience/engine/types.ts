export type ExperienceAct = 0 | 1 | 2 | 3 | 4 | 5;
export type ExperienceTier = 'T2' | 'T1' | 'T0';
export type ExperienceRole = 'student' | 'teacher' | 'institution';


export interface DeterministicConfig {
  seed: number;
  frozenTimeSec: number | null;
}

export interface Point2D {
  x: number;
  y: number;
  pressure?: number;
}
