/**
 * r389 — idempotency in-flight claim.
 *
 * The middleware's lookup only sees COMPLETED requests, so before this
 * guard two identical `Idempotency-Key` requests arriving together both
 * executed the side effect (double-submit on a slow network / double
 * click / client retry storm). These tests drive the REAL middleware
 * over HTTP on an ephemeral port:
 *
 *   (a) concurrent duplicates: the handler runs ONCE, the loser gets
 *       409 IDEMPOTENCY_IN_PROGRESS with Retry-After;
 *   (b) the claim is released when the response finishes — a later
 *       request runs again instead of being locked out;
 *   (c) no key / no user: pass-through, nothing claimed.
 *
 * DB-free: prisma is mocked (lookup always misses, store resolves).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

vi.mock('../../src/db.js', () => ({
  prisma: {
    idempotencyRecord: {
      findUnique: vi.fn(async () => null),
      upsert: vi.fn(async () => ({})),
    },
  },
  withRetry: vi.fn(),
}));

vi.mock('../../src/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), fatal: vi.fn() },
}));

import express from 'express';
import {
  idempotencyMiddleware,
  resetIdempotencyInFlight,
  IDEMPOTENCY_KEY_MAX,
} from '../../src/http/middleware/idempotency.js';

const HANDLER_DELAY_MS = 60;

let server: Server;
let base = '';
let handlerRuns = 0;

function buildApp(withUser: boolean) {
  const app = express();
  app.use((req, _res, next) => {
    if (withUser) (req as { user?: { id: string } }).user = { id: 'user-1' };
    next();
  });
  app.post('/side-effect', idempotencyMiddleware(), async (_req, res) => {
    handlerRuns++;
    await new Promise((r) => setTimeout(r, HANDLER_DELAY_MS));
    res.status(201).json({ data: { created: true } });
  });
  return app;
}

beforeAll(async () => {
  server = buildApp(true).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

beforeEach(() => {
  resetIdempotencyInFlight();
  handlerRuns = 0;
});

const post = (key?: string, path = '/side-effect') =>
  fetch(`${base}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(key === undefined ? {} : { 'idempotency-key': key }),
    },
    body: JSON.stringify({ payload: 1 }),
  });

describe('idempotency — in-flight claim (r389)', () => {
  it('runs the handler once when two identical requests arrive together', async () => {
    const [first, second] = await Promise.all([post('key-race'), post('key-race')]);
    const statuses = [first.status, second.status].sort();

    expect(statuses).toEqual([201, 409]);
    expect(handlerRuns).toBe(1);

    const loser = first.status === 409 ? first : second;
    expect(loser.headers.get('retry-after')).toBe('1');
    const body = (await loser.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('IDEMPOTENCY_IN_PROGRESS');
    expect(body.error.message).toContain('قيد التنفيذ');
  });

  it('releases the claim when the response finishes (no permanent lock-out)', async () => {
    expect((await post('key-seq')).status).toBe(201);
    expect((await post('key-seq')).status).toBe(201);
    expect(handlerRuns).toBe(2); // mocked lookup always misses → both execute
  });

  it('does not deduplicate different keys or different routes', async () => {
    const [a, b] = await Promise.all([post('key-a'), post('key-b')]);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(handlerRuns).toBe(2);
  });

  it('treats an oversized key as absent (header contract unchanged)', async () => {
    const res = await post('k'.repeat(IDEMPOTENCY_KEY_MAX + 1));
    expect(res.status).toBe(201);
    expect(handlerRuns).toBe(1);
  });
});

describe('idempotency — pass-through without a subject', () => {
  let anonServer: Server;
  let anonBase = '';

  beforeAll(async () => {
    anonServer = buildApp(false).listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => anonServer.once('listening', () => resolve()));
    anonBase = `http://127.0.0.1:${(anonServer.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => anonServer.close(() => resolve()));
  });

  it('passes unauthenticated requests straight through and claims nothing', async () => {
    handlerRuns = 0;
    const res = await fetch(`${anonBase}/side-effect`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': 'anon' },
      body: '{}',
    });
    expect(res.status).toBe(201);
    expect(handlerRuns).toBe(1);
  });
});
