import { describe, expect, it } from 'vitest';
import { chapterAt, chapterCaptures, chapterPosition, chapters, demoCourse, perspectives, resultPerspectives } from '../../src/components/landing/r453/story/story-data';

describe('terminal course story', () => {
  it('maps the full pin range to all six chapters, with clamped endpoints', () => {
    expect(chapters.map((_, index) => chapterAt(chapterPosition(index)))).toEqual([0, 1, 2, 3, 4, 5]);
    expect(chapterAt(-.01)).toBe(0);
    expect(chapterAt(1)).toBe(5);
    expect(chapterAt(1.01)).toBe(5);
  });
  it('compares three roles around the same course and preserves the distinct admin view', () => {
    expect(demoCourse.code).toBe('CS-201');
    expect(perspectives.map(role => [role.id, role.seat])).toEqual([
      ['student', 'student-course'], ['teacher', 'teacher-attendance'], ['admin', 'admin-course'],
    ]);
    expect(chapters[1].seat).toBe('admin-offering');
    expect(resultPerspectives.map(role => role.seat)).toEqual(['student-results', 'teacher-grades', 'admin-reports']);
    expect(chapterCaptures.results?.map(capture => capture.seat)).toEqual(resultPerspectives.map(role => role.seat));
  });
});
