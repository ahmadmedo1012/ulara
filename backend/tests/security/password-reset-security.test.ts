/**
 * Security regression tests (V1/V2):
 *  - Origin-header poisoning prevention (`resolveTrustedAppOrigin`)
 *  - Cross-tenant, OWNER, and faculty-scope enforcement on `POST /api/v1/users/:id/reset-link`
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

const { mintMock } = vi.hoisted(() => ({
  mintMock: vi.fn(async () => 'A'.repeat(43)),
}));

vi.mock('../../src/modules/auth/password-reset.service.js', () => ({
  mintResetTokenForUser: mintMock,
  requestPasswordReset: vi.fn(async () => null),
  resetPassword: vi.fn(async () => {}),
  TOKEN_TTL_MS: 30 * 60_000,
  RESET_TOKEN_REFUSAL: 'الرابط غير صالح أو منتهي الصلاحية',
}));

vi.mock('../../src/db.js', () => ({
  prisma: {
    user: { findUnique: vi.fn(), count: vi.fn() },
    membership: { findFirst: vi.fn(), findMany: vi.fn() },
    institution: { findFirst: vi.fn() },
  },
  withRetry: vi.fn(),
}));

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db.js';
import { signAccessToken } from '../../src/lib/jwt.js';
import { resolveTrustedAppOrigin } from '../../src/lib/sanctioned-url.js';

let baseUrl = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;

beforeAll(() => {
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('resolveTrustedAppOrigin (V1 origin poisoning guard)', () => {
  it('accepts allowlisted origins normalized without trailing slash or path', () => {
    expect(
      resolveTrustedAppOrigin('https://ulara.vercel.app/', {
        allowedOrigins: ['https://ulara.vercel.app'],
        isProduction: true,
      }),
    ).toBe('https://ulara.vercel.app');
  });

  it('rejects untrusted, credential-smuggling, and non-http origins', () => {
    const opts = {
      allowedOrigins: ['https://ulara.vercel.app'],
      appOrigin: 'https://ulara.vercel.app',
      isProduction: true,
    };
    for (const evil of [
      'https://evil.example',
      'https://ulara.vercel.app.evil.example',
      'https://ulara.vercel.app@evil.example',
      'javascript:alert(1)',
      '//evil.example',
      '',
    ]) {
      expect(resolveTrustedAppOrigin(evil, opts), evil).toBe('https://ulara.vercel.app');
    }
  });
});

describe('POST /api/v1/users/:id/reset-link authorisation (V2 IDOR/tenant guard)', () => {
  const postResetLink = (targetId: string, token: string, extraHeaders: Record<string, string> = {}) =>
    fetch(`${baseUrl}/api/v1/users/${targetId}/reset-link`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        ...extraHeaders,
      },
    });

  it('rejects contextless ADMIN (403 INSTITUTION_CONTEXT_REQUIRED) before minting', async () => {
    const token = signAccessToken('admin-1', Role.ADMIN, null);
    const res = await postResetLink('student-1', token);
    expect(res.status).toBe(403);
    expect(mintMock).not.toHaveBeenCalled();
  });

  it('forbids an institutional ADMIN from minting a reset link for OWNER', async () => {
    vi.mocked(prisma.membership.findFirst).mockResolvedValueOnce({ id: 'mem-admin', institutionId: 'inst-a' } as never);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: 'owner-1',
      role: Role.OWNER,
      isActive: true,
      studentProfiles: [],
      teacherProfiles: [],
    } as never);

    const token = signAccessToken('admin-1', Role.ADMIN, 'inst-a');
    const res = await postResetLink('owner-1', token);
    expect(res.status).toBe(403);
    expect(mintMock).not.toHaveBeenCalled();
  });

  it('forbids an ADMIN of inst-a from resetting a user outside inst-a (cross-tenant IDOR)', async () => {
    vi.mocked(prisma.membership.findFirst)
      .mockResolvedValueOnce({ id: 'mem-admin', institutionId: 'inst-a' } as never) // caller context check
      .mockResolvedValueOnce(null); // target membership in inst-a
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: 'foreign-student',
      role: Role.STUDENT,
      isActive: true,
      studentProfiles: [],
      teacherProfiles: [],
    } as never);

    const token = signAccessToken('admin-1', Role.ADMIN, 'inst-a');
    const res = await postResetLink('foreign-student', token);
    expect(res.status).toBe(403);
    expect(mintMock).not.toHaveBeenCalled();
  });

  it('forbids a faculty-scoped ADMIN from resetting a student of another faculty', async () => {
    vi.mocked(prisma.membership.findFirst)
      .mockResolvedValueOnce({ id: 'mem-admin', institutionId: 'inst-a' } as never)
      .mockResolvedValueOnce({ id: 'mem-stu' } as never);
    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce({
        id: 'student-other-fac',
        role: Role.STUDENT,
        isActive: true,
        studentProfiles: [{ facultyId: 'fac-2' }],
        teacherProfiles: [],
      } as never)
      .mockResolvedValueOnce({ role: Role.ADMIN, scopeFacultyId: 'fac-1' } as never);

    const token = signAccessToken('admin-1', Role.ADMIN, 'inst-a');
    const res = await postResetLink('student-other-fac', token);
    expect(res.status).toBe(403);
    expect(mintMock).not.toHaveBeenCalled();
  });

  it('ignores attacker Origin header and pins URL to allowlisted fallback on legitimate mint', async () => {
    vi.mocked(prisma.membership.findFirst)
      .mockResolvedValueOnce({ id: 'mem-admin', institutionId: 'inst-a' } as never)
      .mockResolvedValueOnce({ id: 'mem-stu' } as never);
    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce({
        id: 'student-1',
        role: Role.STUDENT,
        isActive: true,
        studentProfiles: [{ facultyId: 'fac-1' }],
        teacherProfiles: [],
      } as never)
      .mockResolvedValueOnce({ role: Role.ADMIN, scopeFacultyId: 'fac-1' } as never);

    const token = signAccessToken('admin-1', Role.ADMIN, 'inst-a');
    const res = await postResetLink('student-1', token, { Origin: 'https://evil-phish.example' });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { data: { url: string } };
    expect(body.data.url).not.toContain('evil-phish');
    expect(body.data.url).toMatch(/^http:\/\/localhost:5173\/auth\/reset-password\?token=/);
    expect(mintMock).toHaveBeenCalledWith('student-1', 'admin-1');
  });
});
