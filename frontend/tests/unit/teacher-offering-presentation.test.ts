import { describe, expect, it } from 'vitest';
import type { TeacherOffering } from '../../src/hooks/resources/teacher';
import { observedAttendance, recordedGrade, teacherTimetable } from '../../src/pages/teacher/offeringPresentation';

const measured = (count: number, pct: number | null) => ({
  metricEvidence: { gradedArtifactCount: count, countableAttendanceRecordCount: count, observedAttendancePct: pct },
});

describe('teacher display evidence', () => {
  it('does not use old-server numeric defaults or an empty observation as measurements', () => {
    expect(recordedGrade(0, {})).toBeNull();
    expect(recordedGrade(0, measured(0, null))).toBeNull();
    expect(observedAttendance(undefined)).toBeNull();
    expect(observedAttendance({})).toBeNull();
    expect(observedAttendance(measured(0, null))).toBeNull();
    expect(observedAttendance(measured(0, 100))).toBeNull();
  });

  it('retains earned zero, recorded 100 and late half credit', () => {
    expect(recordedGrade(0, measured(1, 0))).toBe(0);
    expect(observedAttendance(measured(1, 0))).toBe(0);
    expect(observedAttendance(measured(1, 100))).toBe(100);
    expect(observedAttendance(measured(1, 50))).toBe(50);
    expect(observedAttendance(measured(1, null))).toBeNull();
  });
});

function offering({ id, startTime, endTime, term = '2024-FALL', dayOfWeek = 0 }: {
  id: string;
  startTime: string;
  endTime: string;
  term?: string;
  dayOfWeek?: number;
}): TeacherOffering {
  return {
    id, term, room: 'قاعة 301', capacity: 40,
    course: { id, code: id, name: id, iconEmoji: null, themeColor: null, credits: 3 },
    _count: { enrollments: 0, assignments: 0, lectures: 0, examTemplates: 0 },
    schedule: [{ id: `slot-${id}`, dayOfWeek, startTime, endTime, room: null }],
  };
}

describe('teacher weekly timetable evidence', () => {
  it('retains every row but warns only overlapping distinct offerings on the same term and weekday', () => {
    const timetable = teacherTimetable([
      offering({ id: 'SE301', startTime: '08:00', endTime: '09:30' }),
      offering({ id: 'CT301', startTime: '08:15', endTime: '09:30' }),
      offering({ id: 'NET301', startTime: '09:30', endTime: '10:30' }),
      offering({ id: 'WEB301', startTime: '08:00', endTime: '09:30', term: '2025-FALL' }),
      offering({ id: 'DB302', startTime: '08:00', endTime: '09:30', dayOfWeek: 1 }),
    ]);
    const rows = timetable.flatMap(({ days }) => days.flatMap(({ items }) => items));
    expect(rows.map((r) => [r.courseCode, r.overlapping])).toEqual([
      ['SE301', true], ['CT301', true], ['NET301', false], ['DB302', false], ['WEB301', false],
    ]);
    expect(timetable.map((t) => t.term)).toEqual(['2024-FALL', '2025-FALL']);
  });

  it('does not mistake two records of a single offering for competing classes', () => {
    const a = offering({ id: 'SE301', startTime: '08:00', endTime: '10:30' });
    a.schedule.push({ ...a.schedule[0]!, id: 'another', startTime: '08:30' });
    expect(teacherTimetable([a])[0]?.days[0]?.items.map((x) => x.overlapping)).toEqual([false, false]);
  });
});
