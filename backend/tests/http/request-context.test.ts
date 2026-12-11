/**
 * r388 — request correlation + access-log middleware pins.
 *
 * The REAL app boots on an ephemeral port (the ping.test.ts pattern) with
 * prisma mocked, no database. Contracts:
 *
 *   (a) every response carries a generated X-Request-Id (UUID shape);
 *   (b) a safe inbound X-Request-Id is echoed verbatim (trace continuity);
 *   (c) an unsafe/oversized inbound id is REPLACED, never reflected;
 *   (d) API responses carry Cache-Control: no-store (user-scoped data);
 *   (e) the finish log line carries the correlation id, path WITHOUT the
 *       query string, status and duration, and no client IP/query;
 *   (f) invite validation logs a route label, not a code.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';

const { findInvite } = vi.hoisted(() => ({ findInvite: vi.fn() }));

vi.mock('../../src/db.js', () => ({
  prisma: { $queryRaw: vi.fn(), inviteCode: { findUnique: findInvite } },
  withRetry: vi.fn(),
}));

vi.mock('../../src/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), fatal: vi.fn() },
}));

import { createApp } from '../../src/app.js';
import { logger } from '../../src/logger.js';
import { normalizeRequestId, sanitizeLogPath, REQUEST_ID_MAX_LENGTH } from '../../src/http/middleware/requestContext.js';

type Server = ReturnType<ReturnType<typeof createApp>['listen']>;

const boot = () => {
  const server = createApp().listen(0);
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { server, baseUrl };
};

const close = (server: Server) =>
  new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });

describe('requestContext — pure helpers', () => {
  it('accepts UUID / trace-id shapes and rejects everything else', () => {
    expect(normalizeRequestId('3f2504e0-4f89-11d3-9a0c-0305e82c3301')).toBe(
      '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
    );
    expect(normalizeRequestId('req_abc-123.4')).toBe('req_abc-123.4');
    expect(normalizeRequestId('short')).toBeNull();
    expect(normalizeRequestId('bad id with spaces')).toBeNull();
    expect(normalizeRequestId('line\nbreak-attempt')).toBeNull();
    expect(normalizeRequestId('x'.repeat(REQUEST_ID_MAX_LENGTH + 1))).toBeNull();
    expect(normalizeRequestId(undefined)).toBeNull();
    expect(normalizeRequestId(42)).toBeNull();
  });

  it('sanitises control characters and bounds the logged path', () => {
    expect(sanitizeLogPath('/api/v1/ok')).toBe('/api/v1/ok');
    expect(sanitizeLogPath('/api/evil\u0000\u001b')).toBe('/api/evil');
    expect(sanitizeLogPath('')).toBe('/');
    expect(sanitizeLogPath(`/${'a'.repeat(500)}`)).toHaveLength(200);
  });

  it('labels invite validation without decoding or truncating the path parameter first', () => {
    expect(sanitizeLogPath('/API/V1/Invites/%54ESTDATA/Validate/')).toBe('/api/v1/invites/:code/validate');
    expect(sanitizeLogPath(`/api/v1/invites/${'a'.repeat(500)}/validate`)).toBe('/api/v1/invites/:code/validate');
    expect(sanitizeLogPath('/api/v1/invites')).toBe('/api/v1/invites');
    expect(sanitizeLogPath('/api/v1/invites/redeem')).toBe('/api/v1/invites/redeem');
    expect(sanitizeLogPath('/api/v1/invites/fixture-row-id')).toBe('/api/v1/invites/fixture-row-id');
  });
});

describe('requestContext — the running app', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(() => {
    ({ server, baseUrl } = boot());
  });

  afterAll(async () => {
    await close(server);
  });

  it('(a) generates and echoes an X-Request-Id on every response', async () => {
    const res = await fetch(`${baseUrl}/api/v1/ping`);
    expect(res.status).toBe(200);
    const id = res.headers.get('x-request-id');
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it('(b) echoes a safe inbound id verbatim (trace continuity)', async () => {
    const inbound = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';
    const res = await fetch(`${baseUrl}/api/v1/ping`, {
      headers: { 'x-request-id': inbound },
    });
    expect(res.headers.get('x-request-id')).toBe(inbound);
  });

  it('(c) replaces an unsafe inbound id instead of reflecting it', async () => {
    const res = await fetch(`${baseUrl}/api/v1/ping`, {
      headers: { 'x-request-id': 'x'.repeat(400) },
    });
    const returned = res.headers.get('x-request-id') ?? '';
    expect(returned).not.toBe('x'.repeat(400));
    expect(returned.length).toBeLessThanOrEqual(REQUEST_ID_MAX_LENGTH);
  });

  it('(d) marks API responses Cache-Control: no-store', async () => {
    const res = await fetch(`${baseUrl}/api/v1/status`);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('(d2) exposes X-Request-Id to an allowed cross-origin client', async () => {
    const res = await fetch(`${baseUrl}/api/v1/ping`, {
      headers: { origin: 'http://localhost:5173' },
    });
    expect(res.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
    expect((res.headers.get('access-control-expose-headers') ?? '').toLowerCase()).toContain(
      'x-request-id',
    );
  });

  it('(e) logs the finish line with the id, query-free path, status and duration', async () => {
    vi.mocked(logger.warn).mockClear();
    const res = await fetch(`${baseUrl}/api/ghost?secret=should-not-be-logged`, {
      headers: { 'x-request-id': 'trace-12345678' },
    });
    expect(res.status).toBe(404);
    const requestId = res.headers.get('x-request-id');
    expect(requestId).toBe('trace-12345678');

    await vi.waitFor(() => {
      expect(logger.warn).toHaveBeenCalledWith(
        expect.objectContaining({
          requestId: 'trace-12345678',
          method: 'GET',
          path: '/api/ghost',
          status: 404,
          durationMs: expect.any(Number),
        }),
        'http_request',
      );
    });
    // The query string (and any secret inside it) never reaches the log.
    const logged = JSON.stringify(vi.mocked(logger.warn).mock.calls);
    expect(logged).not.toContain('should-not-be-logged');
  });

  it.each([200, 400])('(f) logs the invite route label for status %s', async (status) => {
    const fixtureCode = 'TESTDATA';
    const requestId = `invite-log-fixture-${status}`;
    findInvite.mockResolvedValueOnce(status === 200 ? {
      id: 'fixture-invite', role: 'STUDENT', offeringId: null, departmentId: null,
      facultyId: null, expiresAt: new Date(Date.now() + 60_000), maxUses: 1, usedCount: 0,
    } : null);

    const response = await fetch(`${baseUrl}/api/v1/invites/${fixtureCode}/validate?role=STUDENT`, {
      headers: { 'x-request-id': requestId },
    });
    expect(response.status).toBe(status);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-request-id')).toBe(requestId);
    if (status === 200) {
      expect(await response.json()).toEqual({ data: { valid: true, role: 'STUDENT', scopeLabel: null } });
    }

    const log = status === 200 ? logger.info : logger.warn;
    await vi.waitFor(() => {
      expect(log).toHaveBeenCalledWith(expect.objectContaining({
        requestId,
        method: 'GET',
        path: '/api/v1/invites/:code/validate',
        status,
        durationMs: expect.any(Number),
      }), 'http_request');
    });
    const calls = vi.mocked(log).mock.calls.filter(([entry]) =>
      (entry as { requestId?: string } | undefined)?.requestId === requestId,
    );
    expect(calls).toHaveLength(1);
    expect(JSON.stringify(calls)).not.toContain(fixtureCode);
  });
});
