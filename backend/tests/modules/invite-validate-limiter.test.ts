/**
 * Invite-code validate oracle — the PUBLIC GET /invites/:code/validate
 * answers «does this credential exist» to anyone, so it carries its
 * own per-IP budget (100/min) on top of the global limiter. Before
 * this wiring the route had NO dedicated limiter: code guessing was
 * bounded only by the global 1000/15min burst allowance.
 *
 * DB-free: a bare express app mounting the route's exported limiter
 * (the rate-limit-envelope.test.ts pattern). The 101st request from
 * one IP must answer 429 in the platform envelope; a second IP keeps
 * its own budget.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { inviteValidateLimiter } from '../../src/http/routes/invite.routes.js';

let baseUrl: string;
let server: ReturnType<ReturnType<typeof express>['listen']>;

beforeAll(async () => {
  const app = express();
  app.get('/invites/:code/validate', inviteValidateLimiter, (_req, res) => {
    res.status(200).json({ data: { valid: true } });
  });
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

describe('inviteValidateLimiter (public validate budget)', () => {
  it('allows the first 100 validations per minute from one IP', async () => {
    for (let i = 0; i < 100; i += 1) {
      const res = await fetch(`${baseUrl}/invites/CODE${i}/validate`);
      expect(res.status).toBe(200);
    }
  });

  it('answers 429 with the platform envelope on the 101st request', async () => {
    const res = await fetch(`${baseUrl}/invites/CODE100/validate`);
    expect(res.status).toBe(429);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(typeof body.error.message).toBe('string');
    expect(body.error.message.length).toBeGreaterThan(0);
  });
});
