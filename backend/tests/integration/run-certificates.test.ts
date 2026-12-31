/** Migration 0013: completion rule, certificates of attendance, public check. Real DB and routes. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { AttendanceStatus, Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;
type Actor = Record<string, string>;
const w = {} as {
  admin: Actor; foreign: Actor; trainer: Actor; university: Actor; uniRun: string;
  run: string; good: string; poor: string; excused: string; second: string; here: string;
};

const send = async (method: string, path: string, auth: Actor = {}, body?: unknown) => {
  const res = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: { ...auth, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: (await res.json()) as { data: any } };
};

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await helpers.truncateAll(prisma);

  const member = async (institutionId: string, role: Role) => {
    const user = await helpers.seedUser({ role });
    await helpers.seedMembership(user.id, institutionId, role);
    return { id: user.id, auth: helpers.bearer(user.id, role, institutionId) };
  };
  const provider = async (code: string) => {
    const kind = await prisma.institutionType.upsert({
      where: { code },
      update: {},
      create: { code, nameAr: code, sector: 'TECHNICAL_VOCATIONAL_PROFESSIONAL' },
    });
    const institution = await helpers.seedInstitution();
    await prisma.institution.update({ where: { id: institution.id }, data: { kindId: kind.id, sector: kind.sector } });
    return institution;
  };
  const here = await provider('VOCATIONAL_TRAINING_CENTER');
  const there = await provider('VOCATIONAL_TRAINING_CENTER');
  const uni = await provider('UNIVERSITY');
  const trainer = await member(here.id, Role.TEACHER);
  const runAt = async (institutionId: string, teacherId: string) => {
    const course = await prisma.course.create({ data: { code: 'S-1', name: 'السلامة المهنية', institutionId } });
    return (await prisma.courseOffering.create({ data: { courseId: course.id, teacherId, term: 'A', runStatus: 'CLOSED' } })).id;
  };
  const run = await runAt(here.id, trainer.id);
  const uniAdmin = await member(uni.id, Role.ADMIN);
  const uniRun = await runAt(uni.id, (await member(uni.id, Role.TEACHER)).id);

  const learners: string[] = [];
  for (let i = 0; i < 4; i++) {
    const learner = await member(here.id, Role.STUDENT);
    await prisma.enrollment.create({ data: { offeringId: run, studentId: learner.id } });
    learners.push(learner.id);
  }
  const [good, poor, excused, second] = learners as [string, string, string, string];
  // Two ended sessions. good and second attend both, poor attends one, excused neither.
  const { PRESENT, ABSENT, EXCUSED, LATE } = AttendanceStatus;
  const marks: AttendanceStatus[][] = [[PRESENT, PRESENT, EXCUSED, LATE], [PRESENT, ABSENT, EXCUSED, PRESENT]];
  for (const [i, statuses] of marks.entries()) {
    const startsAt = new Date(Date.UTC(2026, 0, 10 + i, 9));
    const session = await prisma.courseSession.create({
      data: { institutionId: here.id, offeringId: run, trainerId: trainer.id, startsAt, endsAt: new Date(startsAt.getTime() + 7200_000) },
    });
    await prisma.attendanceSession.create({
      data: {
        offeringId: run,
        date: startsAt,
        courseSessionId: session.id,
        records: { create: statuses.map((status, n) => ({ studentId: learners[n]!, status })) },
      },
    });
  }
  Object.assign(w, {
    admin: (await member(here.id, Role.ADMIN)).auth,
    foreign: (await member(there.id, Role.ADMIN)).auth,
    university: uniAdmin.auth,
    trainer: trainer.auth,
    run, uniRun, good, poor, excused, second, here: here.id,
  });
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

describe('run certificates', () => {
  const issue = (ids: string[], auth = w.admin) => send('POST', `/offerings/${w.run}/certificates`, auth, { studentIds: ids });

  it('is for the provider that owns the run, and its admins only', async () => {
    const path = `/offerings/${w.run}/completion`;
    expect((await send('GET', path)).status).toBe(401);
    expect((await send('GET', path, w.trainer)).status).toBe(403);
    expect((await send('GET', path, w.foreign)).status).toBe(403);
    expect((await send('GET', `/offerings/${w.uniRun}/completion`, w.university)).status).toBe(403);
  });

  it('issues only under a rule, to those who meet it, once; then verifies and revokes', async () => {
    expect((await issue([w.good])).status).toBe(409); // no rule yet
    expect((await send('PUT', `/offerings/${w.run}/completion-rule`, w.admin, { minAttendancePct: 75 })).status).toBe(200);

    // Sessions are over but the run's own window is not: more may still be added.
    await prisma.courseOffering.update({ where: { id: w.run }, data: { endsAt: new Date(Date.now() + 86_400_000) } });
    expect((await issue([w.good])).status).toBe(409);
    await prisma.courseOffering.update({ where: { id: w.run }, data: { endsAt: null } });

    const before = await send('GET', `/offerings/${w.run}/completion`, w.admin);
    expect(before.body.data.licence).toBe('NONE');
    expect((await issue([w.good])).status).toBe(409); // no licence
    const authority = await prisma.regulatoryAuthority.upsert({
      where: { code: 'TEST_AUTHORITY' }, update: {}, create: { code: 'TEST_AUTHORITY', nameAr: 'جهة اختبار' },
    });
    const licence = await prisma.operationalLicense.create({
      data: { institutionId: w.here, authorityId: authority.id, kind: 'OPERATING_PERMIT', status: 'ACTIVE' },
    });
    expect((await issue([w.good])).status).toBe(409); // recorded, not checked
    await prisma.operationalLicense.update({ where: { id: licence.id }, data: { verifiedAt: new Date(), expiresAt: new Date(Date.now() - 1000) } });
    expect((await issue([w.good])).status).toBe(409); // checked, but expired
    await prisma.operationalLicense.update({ where: { id: licence.id }, data: { expiresAt: null } });
    const by = new Map<string, any>(before.body.data.students.map((s: any) => [s.studentId, s]));
    expect(by.get(w.good)).toMatchObject({ attendancePct: 100, eligible: true });
    expect(by.get(w.poor)).toMatchObject({ attendancePct: 50, eligible: false });
    // Excused is not attended.
    expect(by.get(w.excused)).toMatchObject({ attendancePct: 0, eligible: false });

    expect((await issue([w.good, w.poor])).status).toBe(409); // all or nothing
    expect(await prisma.runCertificate.count()).toBe(0);
    expect((await issue([w.good], w.foreign)).status).toBe(403);

    const [a, b] = await Promise.all([issue([w.good]), issue([w.good])]);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(a.body.data.length + b.body.data.length).toBe(1);
    const certificate = [...a.body.data, ...b.body.data][0];
    expect((await send('PUT', `/offerings/${w.run}/completion-rule`, w.admin, { minAttendancePct: 50 })).status).toBe(409);

    const code = certificate.code as string;
    const spaced = `${code.slice(0, 4)}-${code.slice(4)}`.toLowerCase();
    const open = await send('GET', `/certificates/verify/${spaced}`);
    expect(open.status).toBe(200);
    expect(Object.keys(open.body.data).sort()).toEqual(
      ['courseName', 'holderName', 'institutionName', 'issuedAt', 'licenceVerifiedAtIssue', 'providerSuspended', 'revokedAt', 'runEndsAt', 'runStartsAt', 'status', 'type'],
    );
    expect(open.body.data).toMatchObject({ status: 'VALID', courseName: 'السلامة المهنية', providerSuspended: false, licenceVerifiedAtIssue: true });
    expect((await send('GET', '/certificates/verify/AAAAAAAAAAAAAAAA')).status).toBe(404);

    const revoke = `/offerings/${w.run}/certificates/${certificate.id}/revoke`;
    // Removed from the run after issue: the certificate must stay visible so it can be revoked.
    await prisma.enrollment.delete({ where: { studentId_offeringId: { studentId: w.good, offeringId: w.run } } });
    const removed = await send('GET', `/offerings/${w.run}/completion`, w.admin);
    expect(removed.body.data.students.find((s: any) => s.studentId === w.good)).toMatchObject({
      eligible: false, certificate: { id: certificate.id },
    });
    await prisma.enrollment.create({ data: { offeringId: w.run, studentId: w.good } });
    expect((await send('POST', revoke, w.foreign, { reason: 'خطأ' })).status).toBe(403);
    expect((await send('POST', revoke, w.admin, { reason: 'خطأ في الاسم' })).status).toBe(200);
    expect((await send('POST', revoke, w.admin, { reason: 'خطأ في الاسم' })).status).toBe(404);
    expect((await send('GET', `/certificates/verify/${code}`)).body.data.status).toBe('REVOKED');
    expect((await issue([w.good])).body.data).toHaveLength(1); // reissue after revoke
    // The holder hears of each issue and the withdrawal once; refused and repeated calls say nothing.
    const told = await prisma.notification.findMany({ orderBy: { createdAt: 'asc' }, select: { userId: true, title: true, body: true } });
    expect(told).toEqual(['صدرت شهادة حضورك', 'سُحبت شهادة حضورك', 'صدرت شهادة حضورك'].map((title) => ({ userId: w.good, title, body: 'السلامة المهنية' })));
  });

  it('waits until every session has ended and has a roll call', async () => {
    const offering = await prisma.courseSession.findFirstOrThrow({ where: { offeringId: w.run } });
    await prisma.courseSession.create({
      data: {
        institutionId: offering.institutionId, offeringId: w.run, trainerId: offering.trainerId,
        startsAt: new Date('2026-02-01T09:00:00Z'), endsAt: new Date('2026-02-01T11:00:00Z'),
      },
    });
    expect((await issue([w.second])).status).toBe(409);
  });
});
