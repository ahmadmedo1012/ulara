/** The roll call opens on the linked course, else today's lecture, not simply
 *  the first course in the list. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const offering = (id: string, name: string, schedule: Array<{ dayOfWeek: number; startTime: string }>) =>
  ({ id, term: 'ربيع 2026', course: { id: `c-${id}`, name, code: id }, schedule });
// 2026-03-09 is a Monday (dayOfWeek 1).
const offerings = [
  offering('offA', 'شبكات الحاسوب', [{ dayOfWeek: 0, startTime: '09:00' }]),
  offering('offB', 'قواعد البيانات', [{ dayOfWeek: 1, startTime: '08:00' }]),
  offering('offC', 'هندسة البرمجيات', [{ dayOfWeek: 1, startTime: '12:00' }]),
];

const substitute = vi.hoisted(() => [] as Array<Record<string, unknown>>);

vi.mock('../../src/hooks/useResources', () => ({
  useTeacherOfferings: () => ({ data: offerings, isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useTeacherStudents: () => ({ data: [], isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useRecordAttendance: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  useRunSessions: () => ({ data: [] }),
  useSubstituteSessions: () => ({ data: substitute }),
  useOfferingAttendance: () => ({ data: [], isPending: false, isError: false, error: null, refetch: vi.fn() }),
}));

import { AttendancePage } from '../../src/pages/teacher/TeacherPages';

const openAt = (tripoli: string, url = '/teacher/attendance') => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${tripoli}+02:00`));
  render(<MemoryRouter initialEntries={[url]}><AttendancePage /></MemoryRouter>);
  return (screen.getByRole('combobox') as HTMLSelectElement).value;
};

describe('roll call opening course', () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    ['before the first lecture', '2026-03-09T07:00:00', 'offB'],
    ['during the first', '2026-03-09T09:00:00', 'offB'],
    ['once the second has started', '2026-03-09T12:30:00', 'offC'],
    ['on a day with no lecture', '2026-03-12T10:00:00', 'offA'],
  ])('%s', (_, at, id) => {
    expect(openAt(at)).toBe(id);
  });

  it.each([
    ['gives a shared start time to the newer course', 'ربيع 2026'],
    ['ignores an earlier term\'s weekly slot', 'خريف 2025'],
  ])('%s', (_, term) => {
    offerings.push({ ...offering('offOld', 'مقرّر أقدم', [{ dayOfWeek: 1, startTime: '12:00' }]), term });
    try {
      expect(openAt('2026-03-09T12:30:00')).toBe('offC');
    } finally {
      offerings.pop();
    }
  });

  it('honours ?offering= and ignores an unknown one', () => {
    expect(openAt('2026-03-09T09:00:00', '/teacher/attendance?offering=offA')).toBe('offA');
  });

  it('falls back when the linked course is not the teacher\'s', () => {
    expect(openAt('2026-03-09T09:00:00', '/teacher/attendance?offering=nope')).toBe('offB');
  });

  it('lists a session I substitute on, named by its course', () => {
    substitute.push({
      id: 's1', offeringId: 'other', courseName: 'السلامة المهنية', startsAt: '2026-03-09T06:00:00Z',
      endsAt: '2026-03-09T07:00:00Z', room: null, link: null, topic: null, cancelledAt: null, facility: null,
    });
    try {
      openAt('2026-03-09T09:00:00');
      expect(screen.getByRole('button', { name: /^حضور جلسة السلامة المهنية/ })).toBeTruthy();
    } finally {
      substitute.pop();
    }
  });
});
