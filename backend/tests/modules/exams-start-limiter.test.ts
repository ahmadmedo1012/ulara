/**
 * Backend unit test — r382: POST /exams/templates/:id/start carries a
 * per-user route limiter, so a resume/reconnect burst cannot hammer the
 * (template + questions + FOR UPDATE transaction) handler unbounded.
 *
 * Failing-first bridge for the measured defect: before the limiter,
 * 25 consecutive starts all reached the handler (25×404 against the
 * live dev backend) — zero 429s ever surfaced.
 *
 * DB-free: real createApp on an ephemeral port, prisma mocked. The
 * template mock is DRAFT, so every sub-limit request 403s at the
 * handler (published-state guard, before any further DB touch) — the
 * (limit+1)th request must 429 BEFORE the handler runs, in the platform
 * error envelope. The mock therefore needs exactly one model read.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    examTemplate: { findUnique: vi.fn() },
  },
  withRetry: vi.fn(),
}));

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db.js';
import { signAccessToken } from '../../src/lib/jwt.js';

let server: ReturnType<ReturnType<typeof createApp>['listen']>;
let base: string;

beforeAll(() => {
  server = createApp().listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((r) => server.close(() => r()));
});

describe('POST /exams/templates/:id/start — route limiter (r382)', () => {
  it('429s the (limit+1)th rapid start in the error envelope', async () => {
    vi.mocked(prisma.examTemplate.findUnique).mockResolvedValue({
      id: 't1',
      status: 'DRAFT',
      durationMin: 30,
      questions: [],
      offeringId: null,
      facultyId: null,
    } as never);
    const headers = {
      authorization: `Bearer ${signAccessToken('student-limiter', Role.STUDENT, null)}`,
      'x-forwarded-for': '10.9.3.9',
    };
    const post = () => fetch(`${base}/api/v1/exams/templates/t1/start`, { method: 'POST', headers });

    const first = await post();
    expect(first.status).toBe(403); // DRAFT guard — the handler still runs
    for (let i = 1; i < 20; i++) {
      const res = await post();
      expect(res.status).toBe(403);
      await res.text();
    }
    const limited = await post();
    expect(limited.status).toBe(429);
    const body = (await limited.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(body.error.message).toMatch(/[\u0600-\u06FF]/); // Arabic, D17-3
  });
});
