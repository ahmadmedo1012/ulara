/**
 * r395 — allowPublicRevalidation: anonymous PII-free GETs revalidate via the
 * weak ETag Express already computes (304 on an unchanged body); an
 * authenticated caller keeps the default policy untouched.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { allowPublicRevalidation } from '../../src/lib/http-cache.js';

let server: ReturnType<ReturnType<typeof express>['listen']>;
let base = '';

beforeAll(() => {
  const app = express();
  app.use((req, _res, next) => {
    if (req.header('x-test-user')) (req as unknown as { user: object }).user = { id: 'u1' };
    next();
  });
  app.get('/list', (req, res) => {
    allowPublicRevalidation(req, res);
    res.json({ data: [{ id: 'a' }, { id: 'b' }] });
  });
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe('allowPublicRevalidation', () => {
  it('anonymous: public, no-cache + ETag + Vary, then 304 with no body on If-None-Match', async () => {
    const first = await fetch(`${base}/list`);
    expect(first.status).toBe(200);
    expect(first.headers.get('cache-control')).toBe('public, no-cache');
    expect(first.headers.get('vary')).toMatch(/Authorization/);
    expect(first.headers.get('vary')).toMatch(/Cookie/);
    const etag = first.headers.get('etag');
    expect(etag).toMatch(/^W\//);
    expect(await first.json()).toEqual({ data: [{ id: 'a' }, { id: 'b' }] });
    // node:http, not fetch: undici treats a hand-set If-None-Match as its own cache logic.
    const second = await new Promise<{ status: number; body: string }>((resolve, reject) => {
      http.get(`${base}/list`, { headers: { 'if-none-match': etag! } }, (r) => {
        let body = '';
        r.on('data', (c) => (body += c));
        r.on('end', () => resolve({ status: r.statusCode ?? 0, body }));
      }).on('error', reject);
    });
    expect(second.status).toBe(304);
    expect(second.body).toBe('');
  });

  it('authenticated: header untouched (no public policy set by the helper)', async () => {
    const res = await fetch(`${base}/list`, { headers: { 'x-test-user': '1' } });
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBeNull();
  });
});
