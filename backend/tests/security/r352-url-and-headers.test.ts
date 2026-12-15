/**
 * Security regression tests (V3/V6):
 *  - r352 governance document & compliance evidence `fileUrl` XSS scheme rejection
 *  - Express app security headers (CSP, HSTS, X-Content-Type-Options, X-Frame-Options,
 *    Referrer-Policy, Permissions-Policy, COOP) & strict CORS origin rejection
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';

vi.mock('../../src/db.js', () => ({
  prisma: { $queryRaw: vi.fn(async () => [{ '?column?': 1 }]) },
  withRetry: vi.fn((fn: () => unknown) => fn()),
}));

import { createApp } from '../../src/app.js';
import { councilDocumentCreateSchema, evidenceCreateSchema } from '../../src/modules/r352/dto.js';

let baseUrl = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;

beforeAll(() => {
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

describe('r352 governance fileUrl scheme validation (V3)', () => {
  const validId = 'clxxxxxxxxxxxxxxxxxxxxxxxxx';

  it('rejects javascript:/data:/vbscript: on councilDocumentCreateSchema.fileUrl and evidenceCreateSchema.fileUrl', () => {
    for (const evil of ['javascript:alert(1)', 'data:text/html,<script>1</script>', 'vbscript:1', '//evil.example/x.pdf']) {
      expect(
        councilDocumentCreateSchema.safeParse({ titleAr: 'وثيقة', fileUrl: evil }).success,
        evil,
      ).toBe(false);
      expect(
        evidenceCreateSchema.safeParse({
          ownerType: 'ExternalAccreditation',
          ownerId: validId,
          titleAr: 'دليل',
          fileUrl: evil,
        }).success,
        evil,
      ).toBe(false);
    }
  });

  it('accepts https URLs and /api/v1/files/papers/ paths', () => {
    expect(
      councilDocumentCreateSchema.safeParse({
        titleAr: 'وثيقة',
        fileUrl: 'https://cdn.ulara.ly/doc.pdf',
      }).success,
    ).toBe(true);
    expect(
      evidenceCreateSchema.safeParse({
        ownerType: 'ExternalAccreditation',
        ownerId: validId,
        titleAr: 'دليل',
        fileUrl: '/api/v1/files/papers/evidence.pdf',
      }).success,
    ).toBe(true);
  });
});

describe('HTTP transport & browser security headers + CORS allowlist (V6)', () => {
  it('emits hardened CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, COOP, and Permissions-Policy', async () => {
    const res = await fetch(`${baseUrl}/api/v1/ping`);
    expect(res.status).toBe(200);
    const csp = res.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
    expect(res.headers.get('cross-origin-opener-policy')).toBe('same-origin');
    expect(res.headers.get('permissions-policy')).toContain('camera=()');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('refuses disallowed CORS Origin headers without echoing Access-Control-Allow-Origin', async () => {
    const res = await fetch(`${baseUrl}/api/v1/ping`, {
      headers: { Origin: 'https://attacker.example' },
    });
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });
});
