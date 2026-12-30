/** A provider's runs across courses with their attendance. Real DB and route. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;
let baseUrl: string;
type Actor = Record<string, string>;
const w = {} as { admin: Actor; scoped: Actor; otherCentre: Actor; university: Actor; teacher: Actor; student: Actor };

interface Row {
  term: string; course: { code: string }; enrolled: number; sessions: number; rollsTaken: number;
  attendance: { present: number; late: number; absent: number; excused: number; unmarked: number; ratePct: number | null };
}
const read = async (auth: Actor, query = '') => {
  const res = await fetch(`${baseUrl}/api/v1/offerings/runs/report${query}`, { headers: auth });
  return { status: res.status, body: (await res.json()) as { data: Row[]; meta: { total: number; nextCursor?: string } } };
};

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await helpers.truncateAll(prisma);

  const institution = async (code: string) => {
    const kind = await prisma.institutionType.upsert({
      where: { code }, update: {}, create: { code, sector: 'TECHNICAL_VOCATIONAL_PROFESSIONAL', nameAr: code },
    });
    const row = await helpers.seedInstitution();
    await prisma.institution.update({ where: { id: row.id }, data: { kindId: kind.id } });
    return row.id;
  };
  const centre = await institution('VOCATIONAL_TRAINING_CENTER');
  const other = await institution('PRIVATE_TRAINING_PROVIDER');
  const university = await institution('UNIVERSITY');
  const member = async (institutionId: string, role: Role) => {
    const user = await helpers.seedUser({ role });
    await helpers.seedMembership(user.id, institutionId, role);
    return { id: user.id, auth: helpers.bearer(user.id, role, institutionId) };
  };
  w.admin = (await member(centre, Role.ADMIN)).auth;
  w.otherCentre = (await member(other, Role.ADMIN)).auth;
  w.university = (await member(university, Role.ADMIN)).auth;
  const teacher = await member(centre, Role.TEACHER);
  w.teacher = teacher.auth;
  const students: Awaited<ReturnType<typeof member>>[] = [];
  for (let i = 0; i < 4; i += 1) students.push(await member(centre, Role.STUDENT));
  w.student = students[0]!.auth;

  const faculty = await prisma.faculty.create({ data: { name: 'وحدة', city: 'طرابلس', institutionId: centre } });
  const department = await prisma.department.create({ data: { name: 'قسم', facultyId: faculty.id } });
  const scoped = await member(centre, Role.ADMIN);
  await prisma.user.update({ where: { id: scoped.id }, data: { scopeFacultyId: faculty.id } });
  w.scoped = scoped.auth;

  const run = async (institutionId: string, code: string, departmentId: string | null, startsAt: Date | null) => {
    const course = await prisma.course.create({ data: { code, name: code, institutionId, departmentId } });
    return prisma.courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: code, startsAt } });
  };
  const marked = await run(centre, 'MARKED', null, new Date('2027-03-01T09:00:00Z'));
  await run(centre, 'IN-FACULTY', department.id, new Date('2027-01-01T09:00:00Z'));
  await run(other, 'ELSEWHERE', null, null);
  // Three enrolled, one dropped whose marks must not count.
  await prisma.enrollment.createMany({
    data: students.map((s, i) => ({ studentId: s.id, offeringId: marked.id, status: i === 3 ? 'dropped' : 'active' })),
  });
  const session = async (day: number, cancelled: boolean, marks: ('PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED' | null)[] | null) => {
    const startsAt = new Date(Date.UTC(2027, 2, day, 9));
    const made = await prisma.courseSession.create({
      data: {
        institutionId: centre, offeringId: marked.id, trainerId: teacher.id, startsAt,
        endsAt: new Date(startsAt.getTime() + 3_600_000), cancelledAt: cancelled ? startsAt : null,
      },
    });
    if (!marks) return;
    await prisma.attendanceSession.create({
      data: {
        offeringId: marked.id, date: startsAt, courseSessionId: made.id,
        records: { create: marks.flatMap((status, i) => (status ? [{ studentId: students[i]!.id, status }] : [])) },
      },
    });
  };
  await session(1, false, ['PRESENT', 'LATE', 'ABSENT', 'PRESENT']);
  await session(2, false, ['PRESENT', 'EXCUSED', null, 'PRESENT']);
  await session(3, false, null); // no roll call yet
  await session(4, true, ['ABSENT', 'ABSENT', 'ABSENT']); // cancelled
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

describe('provider run report', () => {
  it('lists every course run newest first and counts only enrolled learners over rolls taken', async () => {
    const { status, body } = await read(w.admin);
    expect(status).toBe(200);
    expect(body.data.map((r) => r.term)).toEqual(['MARKED', 'IN-FACULTY']);
    expect(body.meta.total).toBe(2);
    expect(body.data[0]).toMatchObject({
      enrolled: 3, sessions: 3, rollsTaken: 2,
      // 2 present + a late as half, over 6 places less 1 excused = 50%.
      attendance: { present: 2, late: 1, absent: 1, excused: 1, unmarked: 1, ratePct: 50 },
    });
    expect(body.data[1]).toMatchObject({ enrolled: 0, sessions: 0, rollsTaken: 0, attendance: { ratePct: null } });
    expect(JSON.stringify(body)).not.toContain('studentId');
  });

  it('keeps each provider and each faculty scope to itself', async () => {
    expect((await read(w.otherCentre)).body.data.map((r) => r.term)).toEqual(['ELSEWHERE']);
    expect((await read(w.scoped)).body.data.map((r) => r.term)).toEqual(['IN-FACULTY']);
  });

  it('is for a provider admin only', async () => {
    expect((await read(w.university)).status).toBe(403);
    expect((await read(w.teacher)).status).toBe(403);
    expect((await read(w.student)).status).toBe(403);
    expect((await read({})).status).toBe(401);
  });

  it('pages by cursor without repeating a run', async () => {
    const first = await read(w.admin, '?limit=1&cursor=');
    const next = await read(w.admin, `?limit=1&cursor=${first.body.meta.nextCursor}`);
    expect([...first.body.data, ...next.body.data].map((r) => r.term)).toEqual(['MARKED', 'IN-FACULTY']);
    expect((await read(w.admin, '?limit=51')).status).toBe(400);
  });
});
