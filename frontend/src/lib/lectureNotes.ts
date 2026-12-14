import type { LectureNote } from './lectureNotesTypes';
export type { LectureNote } from './lectureNotesTypes';

export function lectureNotesKey(lectureId: string): string {
  return `ula-lecture-notes:${lectureId}`;
}

function isNote(value: unknown): value is LectureNote {
  if (!value || typeof value !== 'object') return false;
  const n = value as LectureNote;
  return Number.isFinite(n.sec) && typeof n.text === 'string' && Number.isFinite(n.savedAt);
}

export function readLectureNotes(lectureId: string): LectureNote[] {
  try {
    const raw = window.localStorage.getItem(lectureNotesKey(lectureId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isNote);
  } catch {
    return [];
  }
}

export function writeLectureNotes(lectureId: string, notes: LectureNote[]): void {
  try {
    window.localStorage.setItem(lectureNotesKey(lectureId), JSON.stringify(notes));
  } catch {
    /* storage unavailable — notes stay in memory for this session */
  }
}