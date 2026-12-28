/** Institutional registers are not readable by ordinary members. Real DB and routes. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;
type Auth = Record<string, string>;
const who: Record<'student' | 'teacher' | 'admin' | 'quality' | 'adminElsewhere' | 'granted', Auth> = {} as never;

const GUARDED = [
  '/institutional/people', '/institutional/people/x', '/institutional/people/x/appointments',
  '/institutional/appointments', '/institutional/appointments/x',
  '/academic/learners', '/academic/learners/x', '/academic/program-enrollments',
  '/academic/training-placements', '/academic/credentials',
  '/compliance/accreditations', '/compliance/licenses', '/compliance/inspections', '/compliance/findings',
  '/compliance/self-assessments', '/compliance/self-assessments/x/items', '/compliance/evidence',
  '/governance/councils', '/governance/councils/x', '/governance/councils/x/meetings',
  '/governance/meetings/x', '/governance/meetings/x/minutes', '/governance/meetings/x/minutes/history',
  '/governance/documents/x/file',
  '/operations/work-orders', '/operations/reservations', '/operations/safety-incidents',
];

const get = (path: string, auth: Auth) => fetch(`${baseUrl}/api/v1${path}`, { headers: auth });

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await helpers.truncateAll(prisma);
  const institution = await helpers.seedInstitution();
  const member = async (global: Role, membership: Role) => {
    const user = await helpers.seedUser({ role: global });
    await helpers.seedMembership(user.id, institution.id, membership);
    return { user, auth: helpers.bearer(user.id, global, institution.id) };
  };
  who.student = (await member(Role.STUDENT, Role.STUDENT)).auth;
  who.teacher = (await member(Role.TEACHER, Role.TEACHER)).auth;
  who.admin = (await member(Role.ADMIN, Role.ADMIN)).auth;
  who.quality = (await member(Role.QUALITY, Role.QUALITY)).auth;
  who.adminElsewhere = (await member(Role.ADMIN, Role.STUDENT)).auth;
  const granted = await member(Role.TEACHER, Role.TEACHER);
  await prisma.userPermission.create({
    data: { userId: granted.user.id, capability: 'PEOPLE_MANAGE', institutionId: institution.id, grant: true },
  });
  who.granted = granted.auth;
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

describe('institutional register reads', () => {
  it.each(GUARDED)('refuses ordinary members and admits staff: %s', async (path) => {
    for (const role of ['student', 'teacher', 'adminElsewhere'] as const) {
      expect((await get(path, who[role])).status, role).toBe(403);
    }
    for (const role of ['admin', 'quality'] as const) {
      // A made-up id is a 404 for staff; what matters is that the guard let them in.
      expect([200, 404], role).toContain((await get(path, who[role])).status);
    }
  });

  it('honours an explicit capability grant for that module only', async () => {
    expect((await get('/academic/learners', who.granted)).status).toBe(200);
    expect((await get('/compliance/findings', who.granted)).status).toBe(403);
  });

  it('leaves the structural catalogues open to members', async () => {
    for (const path of ['/institutional/org-units', '/institutional/org-units/tree', '/academic/programs', '/academic/terms']) {
      expect((await get(path, who.student)).status, path).toBe(200);
    }
  });
});
