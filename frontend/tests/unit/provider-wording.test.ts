import { describe, expect, it } from 'vitest';
import { NAV_BY_ROLE, navFor, roleWord, displayRoleLabel, wordFor } from '../../src/lib/nav';
import { ROUTES } from '../../src/lib/routes';
import { withDatedToday } from '../../src/pages/teacher/TeacherDashboardPage';
import { dayLineSlots } from '../../src/pages/student/DashboardPage';
import { datedDocDays } from '../../src/components/schedule/tripoliClock';

const labels = (role: Parameters<typeof navFor>[0], provider: boolean) =>
  navFor(role, provider).flatMap((g) => [g.label, ...g.items.map((i) => i.label)]);

describe('training-provider wording', () => {
  it('leaves a university exactly as it was', () => {
    for (const role of Object.keys(NAV_BY_ROLE) as Array<keyof typeof NAV_BY_ROLE>) {
      expect(navFor(role, false)).toBe(NAV_BY_ROLE[role]);
    }
    expect(roleWord('STUDENT', false)).toBe('طالب');
    expect(wordFor('إدارة المقرّرات', false)).toBe('إدارة المقرّرات');
  });

  it('speaks of courses, trainers and trainees to a provider', () => {
    for (const role of Object.keys(NAV_BY_ROLE) as Array<keyof typeof NAV_BY_ROLE>) {
      for (const label of labels(role, true)) {
        expect(label).not.toMatch(/مقرّر|مقرر|أستاذ|أساتذة|طالب|طلاب|الجامع|جامعت|كلّيّ/);
      }
    }
    expect(roleWord('TEACHER', true)).toBe('مدرّب');
    expect(displayRoleLabel('TEACHER', 'DEAN', 'الهندسة', true)).toBe('مدرّب');
  });

  it('drops the university-only destinations from a provider menu', () => {
    const routes = (['STUDENT', 'TEACHER', 'ADMIN', 'QUALITY', 'OWNER'] as const)
      .flatMap((role) => navFor(role, true).flatMap((g) => g.items.map((i) => i.to)));
    for (const hidden of [ROUTES.colleges, ROUTES.studentUniversity, ROUTES.studentMap, ROUTES.adminFaculties, ROUTES.studentGamification]) {
      expect(routes).not.toContain(hidden);
    }
    expect(routes).toContain(ROUTES.achievements);
    expect(wordFor('الإنجازات والشهادات', true)).toBe('الشهادات');
  });
});

describe('dated sessions on the trainer day', () => {
  const now = new Date('2027-01-02T08:00:00Z');
  const weekly = { key: 'w', offeringId: 'o1', courseName: 'أ', courseCode: 'A', room: null, startTime: '12:00', endTime: '13:00' };
  const session = { id: 's', offeringId: 'o1', courseCode: 'A', courseName: 'أ', term: 't', startsAt: '2027-01-02T07:00:00Z', endsAt: '2027-01-02T08:00:00Z', room: null, facilityName: 'قاعة 2', link: null, topic: null, trainerName: null, as: 'TRAINER' as const };

  it('a dated session in Tripoli time replaces the weekly slot of its offering only', () => {
    const other = { ...weekly, key: 'x', offeringId: 'o2' };
    expect(withDatedToday([weekly, other], [session], now).map((s) => s.startTime)).toEqual(['09:00', '12:00']);
    expect(withDatedToday([weekly], [session], now).map((s) => s.key)).toEqual(['session:s']);
  });

  it('keeps a cancelled session in place of its weekly slot, marked', () => {
    const rows = withDatedToday([weekly], [{ ...session, status: 'CANCELLED' }], now);
    expect(rows.map((s) => [s.key, s.cancelled])).toEqual([['session:s', true]]);
    expect(datedDocDays([{ ...session, status: 'CANCELLED' }])[0]!.items[0]!.name).toBe('ملغاة: أ');
  });

  it('skips sessions of other days', () => {
    expect(withDatedToday([weekly], [{ ...session, startsAt: '2027-01-02T10:00:00Z' }], now)).toHaveLength(1);
    expect(withDatedToday([], [{ ...session, startsAt: '2027-01-03T07:00:00Z' }], now)).toHaveLength(0);
  });

  it('puts the dated session on the learner’s day line, and nothing when it is cancelled', () => {
    const enrolled = [{ offering: { id: 'o1', course: { name: 'أ', code: 'A' }, schedule: [{ id: 'w', dayOfWeek: 6, startTime: '12:00', endTime: '13:00' }] } }];
    const starts = (rows: Parameters<typeof dayLineSlots>[1]) => dayLineSlots(enrolled, rows, now).map((s) => s.start);
    expect(starts([])).toEqual(['12:00']);
    expect(starts([session])).toEqual(['09:00']);
    expect(starts([{ ...session, status: 'CANCELLED' }])).toEqual([]);
  });
});

describe('dated sessions on the printed schedule', () => {
  it('groups them by Tripoli day with their place and trainer', () => {
    const base = { offeringId: 'o', courseCode: 'A', courseName: 'أ', term: 't', link: null, topic: null, as: 'LEARNER' as const };
    const days = datedDocDays([
      { ...base, id: '1', startsAt: '2027-01-02T23:00:00Z', endsAt: '2027-01-03T00:00:00Z', room: null, facilityName: 'معمل', trainerName: 'سالم' },
      { ...base, id: '2', startsAt: '2027-01-03T07:00:00Z', endsAt: '2027-01-03T08:00:00Z', room: 'قاعة 1', facilityName: null, trainerName: null },
    ]);
    expect(days).toHaveLength(1);
    expect(days[0]!.items.map((i) => [i.time, i.room, i.teacher])).toEqual([['01:00 — 02:00', 'معمل', 'سالم'], ['09:00 — 10:00', 'قاعة 1', '—']]);
  });
});
