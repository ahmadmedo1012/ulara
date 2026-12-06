export type ExperienceAct = 0 | 1 | 2 | 3 | 4 | 5;
export type ExperienceTier = 'T2' | 'T1' | 'T0';
export type ExperienceRole = 'student' | 'teacher' | 'institution';

export type ExperienceIntent =
  | { type: 'ADVANCE'; source: 'hold' | 'tap' | 'key' | 'wheel' | 'swipe' }
  | { type: 'BACK' }
  | { type: 'SKIP_ACT' }
  | { type: 'SKIP_ALL' }
  | { type: 'DRAW_START'; x: number; y: number; pressure: number }
  | { type: 'DRAW_MOVE'; x: number; y: number; pressure: number }
  | { type: 'DRAW_END' }
  | { type: 'OPEN_PLATE'; index: number };

export interface DeterministicConfig {
  seed: number;
  frozenTimeSec: number | null;
}

export interface Point2D {
  x: number;
  y: number;
  pressure?: number;
}
