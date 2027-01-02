import { describe, expect, it } from 'vitest';
import { NAV_BY_ROLE, navFor, roleWord, displayRoleLabel, wordFor } from '../../src/lib/nav';
import { ROUTES } from '../../src/lib/routes';
import { withDatedToday } from '../../src/pages/teacher/TeacherDashboardPage';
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

  it('shows today’s session in Tripoli time in place of that run’s weekly slot', () => {
    expect(withDatedToday([weekly], [session], now).map((s) => s.startTime)).toEqual(['09:00']);
  });

  it('keeps the weekly slot of a run with no session today', () => {
    const other = { ...weekly, offeringId: 'o2' };
    expect(withDatedToday([other], [session], now).map((s) => s.startTime)).toEqual(['09:00', '12:00']);
  });

  it('lists a session that repeats a weekly slot once, and skips other days', () => {
    expect(withDatedToday([weekly], [{ ...session, startsAt: '2027-01-02T10:00:00Z' }], now)).toHaveLength(1);
    expect(withDatedToday([], [{ ...session, startsAt: '2027-01-03T07:00:00Z' }], now)).toHaveLength(0);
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
