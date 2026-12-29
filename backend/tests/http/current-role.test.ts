import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role } from '@prisma/client';

vi.unmock('../../src/http/middleware/currentRole.js');
vi.mock('../../src/db.js', () => ({ prisma: { membership: { findMany: vi.fn() } } }));

const { prisma } = await import('../../src/db.js');
const { membershipRole } = await import('../../src/http/middleware/currentRole.js');
const { signAccessToken } = await import('../../src/lib/jwt.js');

async function run(role: Role, institutionId: string | null) {
  const authorization = `Bearer ${signAccessToken('u1', role, institutionId)}`;
  const req = { header: () => authorization } as never as Parameters<typeof membershipRole>[0];
  const next = vi.fn();
  membershipRole(req, {} as never, next);
  await vi.waitFor(() => expect(next).toHaveBeenCalled());
  return { role: req.membershipRole, lost: req.membershipLost, error: next.mock.calls[0]![0] as unknown };
}

describe('membershipRole', () => {
  const found = (...roles: Role[]) =>
    vi.mocked(prisma.membership.findMany).mockResolvedValue(
      roles.map((role, i) => ({ institutionId: `i${i}`, role })) as never,
    );
  beforeEach(() => { vi.mocked(prisma.membership.findMany).mockReset(); });

  it('lowers a removed or demoted caller', async () => {
    found();
    expect(await run(Role.ADMIN, 'i0')).toMatchObject({ role: Role.STUDENT, lost: true });
    found(Role.TEACHER);
    expect((await run(Role.ADMIN, 'i0')).role).toBe(Role.TEACHER);
    found(Role.STUDENT, Role.STUDENT);
    expect((await run(Role.QUALITY, null)).role).toBe(Role.STUDENT);
  });

  it('leaves owners and students without a lookup', async () => {
    for (const role of [Role.OWNER, Role.STUDENT]) expect((await run(role, 'i0')).role).toBeUndefined();
    expect(prisma.membership.findMany).not.toHaveBeenCalled();
  });

  it('fails the request when the lookup fails', async () => {
    vi.mocked(prisma.membership.findMany).mockImplementation((async () => { throw new Error('db down'); }) as never);
    expect((await run(Role.ADMIN, 'i0')).error).toBeInstanceOf(Error);
  });
});
