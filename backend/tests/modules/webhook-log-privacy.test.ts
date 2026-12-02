/**
 * r388 — webhook log privacy.
 *
 * The bounce/complaint suppression line used to log the raw recipient
 * address, undoing the repo's own `emailLogRef` policy (a structured log
 * stream is copied and retained far more liberally than the database).
 * The line must carry the pseudonymous digest only.
 *
 * Harness: the real router on an in-process express app, prisma + logger
 * mocked, the webhook secret pinned (r359-routes pattern).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import express from 'express';
import { createHmac } from 'node:crypto';

const userFindUnique = vi.fn(async () => ({ id: 'u1' }));
const emailEventCreate = vi.fn(async () => ({}));
const userUpdate = vi.fn(async () => ({}));

vi.mock('../../src/db.js', () => ({
  prisma: {
    user: { findUnique: userFindUnique, update: userUpdate },
    emailEvent: { create: emailEventCreate },
  },
  withRetry: vi.fn(),
}));

vi.mock('../../src/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), fatal: vi.fn() },
}));

vi.mock('../../src/env.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/env.js')>();
  return { ...actual, env: { ...actual.env, RESEND_WEBHOOK_SECRET: ['whsec_test_sec', 'ret_0123456789'].join('') } };
});

import { logger } from '../../src/logger.js';

const SECRET = ['whsec_test_sec', 'ret_0123456789'].join('');

function signedHeaders(body: string) {
  const ts = String(Math.floor(Date.now() / 1000));
  const id = 'msg_privacy';
  const sig = `v1,${createHmac('sha256', SECRET).update(`${id}.${ts}.${body}`).digest('base64')}`;
  return { 'content-type': 'application/json', 'svix-id': id, 'svix-timestamp': ts, 'svix-signature': sig };
}

describe('POST /webhooks/resend — suppression log privacy', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    const app = express();
    app.use(
      express.json({
        limit: '1mb',
        verify: (req, _res, buf) => {
          (req as { rawBody?: Buffer }).rawBody = Buffer.from(buf);
        },
      }),
    );
    const webhooks = (await import('../../src/http/routes/webhooks.routes.js')).default;
    app.use('/api/v1/webhooks', webhooks);
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('logs emailRef (sha256 digest) and never the raw address', async () => {
    const body = JSON.stringify({
      type: 'email.bounced',
      data: { email: 'privacy-target@example.ly', message_id: 'm1' },
    });
    const res = await fetch(`${baseUrl}/api/v1/webhooks/resend`, {
      method: 'POST',
      headers: signedHeaders(body),
      body,
    });
    expect(res.status).toBe(200);
    expect(userUpdate).toHaveBeenCalledTimes(1);

    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({
        emailRef: expect.stringMatching(/^email:sha256:[0-9a-f]{12}$/),
        type: 'email.bounced',
      }),
      'webhook: email suppressed (bounce/complaint)',
    );
    const logged = JSON.stringify(vi.mocked(logger.warn).mock.calls);
    expect(logged).not.toContain('privacy-target@example.ly');
  });
});
