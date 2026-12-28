/** An invite code must not seat more students than the offering holds. Real DB and routes. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});
beforeEach(async () => { await helpers.truncateAll(prisma); });

describe('invite redemption and capacity', () => {
  it('seats only up to capacity, even concurrently, and keeps the refused use', async () => {
    const teacher = await helpers.seedUser({ role: Role.TEACHER });
    const institution = await helpers.seedInstitution();
    const faculty = await prisma.faculty.create({ data: { name: 'كلية', city: 'طرابلس', institutionId: institution.id } });
    const department = await prisma.department.create({ data: { name: 'قسم', facultyId: faculty.id } });
    const course = await prisma.course.create({
      data: { code: `IC-${helpers.uniqueSuffix()}`, name: 'مقرر', departmentId: department.id, institutionId: institution.id },
    });
    const offering = await prisma.courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: '2026-SPRING', capacity: 1 } });
    await prisma.inviteCode.create({
      data: { code: 'SEATS234', role: Role.STUDENT, offeringId: offering.id, createdById: teacher.id, maxUses: 5, expiresAt: new Date(Date.now() + 86_400_000) },
    });
    const students = [await helpers.seedUser({ role: Role.STUDENT }), await helpers.seedUser({ role: Role.STUDENT })];
    for (const s of students) await helpers.seedMembership(s.id, institution.id, Role.STUDENT);

    const redeem = (id: string) => fetch(`${baseUrl}/api/v1/invites/redeem`, {
      method: 'POST',
      headers: { ...helpers.bearer(id, Role.STUDENT, institution.id), 'content-type': 'application/json' },
      body: JSON.stringify({ code: 'SEATS234' }),
    });
    const results = await Promise.all(students.map((s) => redeem(s.id)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.enrollment.count({ where: { offeringId: offering.id } })).toBe(1);
    expect((await prisma.inviteCode.findUniqueOrThrow({ where: { code: 'SEATS234' } })).usedCount).toBe(1);
  });

  // One code serialises on its own usedCount row before it reaches the seat
  // check. Separate codes share nothing but the offering lock.
  it('holds capacity across different codes for the same offering', async () => {
    const teacher = await helpers.seedUser({ role: Role.TEACHER });
    const institution = await helpers.seedInstitution();
    const faculty = await prisma.faculty.create({ data: { name: 'كلية', city: 'طرابلس', institutionId: institution.id } });
    const department = await prisma.department.create({ data: { name: 'قسم', facultyId: faculty.id } });
    const course = await prisma.course.create({
      data: { code: `IC-${helpers.uniqueSuffix()}`, name: 'مقرر', departmentId: department.id, institutionId: institution.id },
    });
    const offering = await prisma.courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: '2026-SPRING', capacity: 2 } });
    const claims: { id: string; code: string }[] = [];
    for (let i = 0; i < 8; i += 1) {
      const student = await helpers.seedUser({ role: Role.STUDENT });
      await helpers.seedMembership(student.id, institution.id, Role.STUDENT);
      const code = `MANY234${i + 2}`;
      await prisma.inviteCode.create({
        data: { code, role: Role.STUDENT, offeringId: offering.id, createdById: teacher.id, maxUses: 1, expiresAt: new Date(Date.now() + 86_400_000) },
      });
      claims.push({ id: student.id, code });
    }

    const results = await Promise.all(claims.map(({ id, code }) => fetch(`${baseUrl}/api/v1/invites/redeem`, {
      method: 'POST',
      headers: { ...helpers.bearer(id, Role.STUDENT, institution.id), 'content-type': 'application/json' },
      body: JSON.stringify({ code }),
    })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 409, 409, 409, 409, 409, 409]);
    expect(await prisma.enrollment.count({ where: { offeringId: offering.id } })).toBe(2);
    expect(await prisma.inviteUse.count()).toBe(2);
  });

  it('rolls a signup back when the code points at a full course', async () => {
    const teacher = await helpers.seedUser({ role: Role.TEACHER });
    const institution = await helpers.seedInstitution();
    const faculty = await prisma.faculty.create({ data: { name: 'كلية', city: 'طرابلس', institutionId: institution.id } });
    const department = await prisma.department.create({ data: { name: 'قسم', facultyId: faculty.id } });
    const course = await prisma.course.create({
      data: { code: `IC-${helpers.uniqueSuffix()}`, name: 'مقرر', departmentId: department.id, institutionId: institution.id },
    });
    const offering = await prisma.courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: '2026-SPRING', capacity: 1 } });
    const holder = await helpers.seedUser({ role: Role.STUDENT });
    await prisma.enrollment.create({ data: { studentId: holder.id, offeringId: offering.id } });
    await prisma.inviteCode.create({
      data: { code: 'FULL2345', role: Role.STUDENT, offeringId: offering.id, createdById: teacher.id, maxUses: 5, expiresAt: new Date(Date.now() + 86_400_000) },
    });
    const email = `full-${helpers.uniqueSuffix()}@example.com`;

    const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email, password: 'Vx9!qmTr4#pLz2', firstName: 'طالب', lastName: 'جديد', role: 'STUDENT',
        institutionId: institution.id, facultyId: faculty.id, departmentId: department.id,
        universityId: 'U-100200', inviteCode: 'FULL2345',
      }),
    });
    expect(res.status).toBe(409);
    expect(await prisma.user.count({ where: { email } })).toBe(0);
    expect((await prisma.inviteCode.findUniqueOrThrow({ where: { code: 'FULL2345' } })).usedCount).toBe(0);
  });
});
