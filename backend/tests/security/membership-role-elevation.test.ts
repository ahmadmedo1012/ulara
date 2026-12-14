/**
 * Security regression tests (V2): cross-institution role escalation prevention.
 *
 * A user whose base User.role is ADMIN (in Institution A) and holds a STUDENT
 * membership in Institution B must receive a STUDENT access token when
 * selecting Institution B, and requireInstitution must bind req.user.role to
 * the live DB membership role.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role, type Membership, type User } from '@prisma/client';

vi.mock('../../src/lib/password.js', () => ({
  hashPassword: vi.fn(async () => 'hashed'),
  verifyPassword: vi.fn(async () => true),
}));

vi.mock('../../src/db.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    membership: { findMany: vi.fn(), findFirst: vi.fn() },
    userSession: { create: vi.fn(async () => ({})), updateMany: vi.fn(async () => ({ count: 1 })), deleteMany: vi.fn(async () => ({ count: 0 })) },
  },
  withRetry: vi.fn(),
}));

import { prisma } from '../../src/db.js';
import { verifyAccessToken } from '../../src/lib/jwt.js';
import { selectInstitution } from '../../src/modules/auth/auth.service.js';
import { requireInstitution } from '../../src/http/middleware/institution.js';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('multi-institution role binding (V2)', () => {
  it('selectInstitution signs accessToken with membership.role rather than global User.role', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: 'user-multi',
      email: 'multi@zu.edu.ly',
      passwordHash: 'hash',
      role: Role.ADMIN,
      firstName: 'أحمد',
      lastName: 'المستخدم',
      avatarColor: '#4F8EF7',
      avatarInitials: 'أم',
      isActive: true,
      failedLoginCount: 0,
      lockedUntil: null,
      tokenVersion: 0,
      scopeFacultyId: null,
      themePreference: 'SYSTEM',
      themePreferenceUpdatedAt: null,
      onboardingCompletedAt: null,
      firedMilestones: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    } as unknown as User);

    const makeMembership = (institutionId: string, role: Role): Membership & { institution: unknown } =>
      ({
        id: `mem-${institutionId}`,
        userId: 'user-multi',
        institutionId,
        role,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        institution: { id: institutionId, name: institutionId, nameEn: institutionId, slug: institutionId, status: 'ACTIVE' },
      }) as unknown as Membership & { institution: unknown };

    vi.mocked(prisma.membership.findMany).mockResolvedValue([
      makeMembership('inst-a', Role.ADMIN),
      makeMembership('inst-b', Role.STUDENT),
    ] as never);

    const { accessToken, user } = await selectInstitution('user-multi', 'inst-b');
    const claims = verifyAccessToken(accessToken);
    expect(claims.inst).toBe('inst-b');
    expect(claims.role).toBe(Role.STUDENT);
    expect(user.membershipRole).toBe(Role.STUDENT);
  });

  it('requireInstitution narrows req.user.role to live membership.role for non-OWNER callers', async () => {
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({
      id: 'mem-inst-b',
      userId: 'user-multi',
      institutionId: 'inst-b',
      role: Role.STUDENT,
      isActive: true,
      institution: { id: 'inst-b', status: 'ACTIVE' },
      studentProfiles: [],
      teacherProfiles: [],
    } as never);

    const req = {
      user: { id: 'user-multi', role: Role.ADMIN, institutionId: 'inst-b' },
    } as unknown as Parameters<typeof requireInstitution>[0];
    const next = vi.fn();

    await requireInstitution(req, {} as never, next);
    expect(next).toHaveBeenCalledWith();
    expect(req.user!.role).toBe(Role.STUDENT);
  });

  it('requireInstitution preserves Role.OWNER even if a membership exists', async () => {
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({
      id: 'mem-inst-b',
      userId: 'owner-1',
      institutionId: 'inst-b',
      role: Role.ADMIN,
      isActive: true,
      institution: { id: 'inst-b', status: 'ACTIVE' },
      studentProfiles: [],
      teacherProfiles: [],
    } as never);

    const req = {
      user: { id: 'owner-1', role: Role.OWNER, institutionId: 'inst-b' },
    } as unknown as Parameters<typeof requireInstitution>[0];
    const next = vi.fn();

    await requireInstitution(req, {} as never, next);
    expect(next).toHaveBeenCalledWith();
    expect(req.user!.role).toBe(Role.OWNER);
  });
});
