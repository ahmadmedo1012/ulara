/**
 * Security regression tests (V2/V3):
 *  - Institution isolation across live sessions, courses/search offering visibility,
 *    lecture transcripts, and research grading/publishing/annotations
 *  - XSS URL scheme guard on teacher profile `websiteUrl`
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    membership: { findFirst: vi.fn() },
    userPermission: { findMany: vi.fn(async () => []) },
    rolePermission: { findMany: vi.fn(async () => []) },
    unitCapabilityGrant: { findMany: vi.fn(async () => []) },
    liveSession: { findUnique: vi.fn(), findMany: vi.fn(async () => []) },
    courseOffering: { findUnique: vi.fn(), findMany: vi.fn(async () => []) },
    lecture: { findUnique: vi.fn(), findMany: vi.fn(async () => []) },
    researchPaper: { findUnique: vi.fn(), findMany: vi.fn(async () => []), updateMany: vi.fn() },
    paperAnnotation: { findUnique: vi.fn(), findMany: vi.fn(async () => []), delete: vi.fn() },
    trainingTrack: { findMany: vi.fn(async () => []) },
    program: { findMany: vi.fn(async () => []) },
    organizationalUnit: { findMany: vi.fn(async () => []) },
    institutionalPerson: { findMany: vi.fn(async () => []) },
  },
  withRetry: vi.fn((fn: () => unknown) => fn()),
}));

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db.js';
import { signAccessToken } from '../../src/lib/jwt.js';
import { offeringVisibilityFilter } from '../../src/http/routes/courses.routes.js';
import { updateProfileSchema } from '../../src/http/routes/teacher-profile.routes.js';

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

const authHdr = (userId: string, role: Role, inst: string | null) => ({
  Authorization: `Bearer ${signAccessToken(userId, role, inst)}`,
});

describe('offeringVisibilityFilter institution fencing (V2)', () => {
  it('pins ADMIN and QUALITY to caller institution when institutionId is provided', () => {
    expect(offeringVisibilityFilter(Role.ADMIN, 'adm-1', 'inst-a')).toEqual({
      course: { institutionId: 'inst-a' },
    });
    expect(offeringVisibilityFilter(Role.QUALITY, 'qual-1', null)).toEqual({
      id: { in: [] },
    });
  });

  it('keeps OWNER platform-wide', () => {
    expect(offeringVisibilityFilter(Role.OWNER, 'owner-1', null)).toEqual({});
  });
});

describe('cross-institution isolation across live, search, curriculum, and research routes (V2)', () => {
  it('GET /live/sessions pins ADMIN with CURRICULUM_EDIT_ANY to their verified institution', async () => {
    vi.mocked(prisma.userPermission.findMany).mockResolvedValue([
      { capability: 'CURRICULUM_EDIT_ANY', grant: true },
    ] as never);
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: 'inst-a' } as never);

    const res = await fetch(`${baseUrl}/api/v1/live/sessions`, {
      headers: authHdr('admin-a', Role.ADMIN, 'inst-a'),
    });
    expect(res.status).toBe(200);
    expect(prisma.liveSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          offering: { course: { institutionId: 'inst-a' } },
        }),
      }),
    );
  });

  it('POST /live/sessions/:id/join denies cross-institution ADMIN with 404', async () => {
    vi.mocked(prisma.liveSession.findUnique).mockResolvedValue({
      id: 'sess-b',
      offeringId: 'off-b',
      status: 'LIVE',
      scheduledAt: new Date(),
    } as never);
    vi.mocked(prisma.courseOffering.findUnique).mockResolvedValue({
      id: 'off-b',
      teacherId: 'teacher-b',
      course: { institutionId: 'inst-b' },
    } as never);
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: 'inst-a' } as never);

    const res = await fetch(`${baseUrl}/api/v1/live/sessions/sess-b/join`, {
      method: 'POST',
      headers: authHdr('admin-a', Role.ADMIN, 'inst-a'),
    });
    expect(res.status).toBe(404);
  });

  it('GET /search/global fences course/lecture candidate scans to inst-a for ADMIN', async () => {
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: 'inst-a' } as never);

    const res = await fetch(`${baseUrl}/api/v1/search/global?q=${encodeURIComponent('برمجة')}`, {
      headers: authHdr('admin-a', Role.ADMIN, 'inst-a'),
    });
    expect(res.status).toBe(200);
    expect(prisma.courseOffering.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ course: { institutionId: 'inst-a' } }),
      }),
    );
    expect(prisma.lecture.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ offering: { course: { institutionId: 'inst-a' } } }),
      }),
    );
  });

  it('GET /lectures/:id/transcript/status enforces offering ownership and institution scope', async () => {
    vi.mocked(prisma.lecture.findUnique).mockResolvedValue({
      offeringId: 'off-b',
      transcriptStatus: 'DONE',
      transcriptError: null,
      transcriptUrl: '/api/v1/files/transcripts/secret.vtt',
    } as never);
    vi.mocked(prisma.userPermission.findMany).mockResolvedValue([
      { capability: 'CURRICULUM_EDIT_OWN', grant: true },
    ] as never);
    vi.mocked(prisma.courseOffering.findUnique).mockResolvedValue({
      teacherId: 'teacher-b',
    } as never);

    const res = await fetch(`${baseUrl}/api/v1/lectures/lec-b/transcript/status`, {
      headers: authHdr('teacher-a', Role.TEACHER, 'inst-a'),
    });
    expect(res.status).toBe(403);
  });

  it('POST /research/:id/grade and /publish and annotations reject foreign-institution ADMIN (404)', async () => {
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: 'inst-a' } as never);
    vi.mocked(prisma.researchPaper.findUnique).mockResolvedValue({
      id: 'paper-b',
      status: 'CHECKS_PASSED',
      institutionId: 'inst-b',
      studentId: 'stu-b',
      reviewerId: null,
      offering: { teacherId: 'teacher-b' },
    } as never);
    vi.mocked(prisma.userPermission.findMany).mockResolvedValue([
      { capability: 'RESEARCH_GRADE_ANY', grant: true },
    ] as never);

    const gradeRes = await fetch(`${baseUrl}/api/v1/research/paper-b/grade`, {
      method: 'POST',
      headers: { ...authHdr('admin-a', Role.ADMIN, 'inst-a'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ grade: 18 }),
    });
    expect(gradeRes.status).toBe(404);
    expect(prisma.researchPaper.updateMany).not.toHaveBeenCalled();

    const pubRes = await fetch(`${baseUrl}/api/v1/research/paper-b/publish`, {
      method: 'POST',
      headers: authHdr('admin-a', Role.ADMIN, 'inst-a'),
    });
    expect(pubRes.status).toBe(404);

    const annGetRes = await fetch(`${baseUrl}/api/v1/research/paper-b/annotations`, {
      headers: authHdr('admin-a', Role.ADMIN, 'inst-a'),
    });
    expect(annGetRes.status).toBe(404);

    vi.mocked(prisma.paperAnnotation.findUnique).mockResolvedValue({
      id: 'note-b',
      authorId: 'teacher-b',
      paper: { institutionId: 'inst-b' },
    } as never);
    const annDelRes = await fetch(`${baseUrl}/api/v1/research/annotations/note-b`, {
      method: 'DELETE',
      headers: authHdr('admin-a', Role.ADMIN, 'inst-a'),
    });
    expect(annDelRes.status).toBe(404);
    expect(prisma.paperAnnotation.delete).not.toHaveBeenCalled();
  });
});

describe('teacher profile websiteUrl XSS guard (V3)', () => {
  it('rejects javascript:, data:, and vbscript: URLs on websiteUrl', () => {
    for (const evil of [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      '//evil.example/x',
    ]) {
      expect(updateProfileSchema.safeParse({ websiteUrl: evil }).success, evil).toBe(false);
    }
  });

  it('accepts valid https/http URLs and null', () => {
    expect(updateProfileSchema.safeParse({ websiteUrl: 'https://scholar.ulara.ly' }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ websiteUrl: 'http://faculty.edu.ly' }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ websiteUrl: null }).success).toBe(true);
  });
});
