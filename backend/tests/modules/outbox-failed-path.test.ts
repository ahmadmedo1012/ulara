/**
 * Backend unit test — the email OUTBOX `failed` path (qwen4 platform
 * audit 2026-12). The r359 suite mocked `sendMail` to ALWAYS succeed, so
 * the refusal branch of `sendMailForUser` — the `SEND_FAILED` EmailEvent
 * row and the `'failed'` return — had ZERO coverage. This file pins it:
 *
 *  · sendMailForUser returns 'failed' and writes a SEND_FAILED event when
 *    the provider refuses (sendMail → false), and never throws.
 *  · the SEND_FAILED event row carries the user id, the address, and the
 *    message subject (the audit trail correlates the refusal); the LOG
 *    stream is what stays pseudonymous (r388).
 *  · runWeeklyDigest counts a refusal as `failed` and CONTINUES to the
 *    next user (a provider outage cannot abort the whole sweep).
 *  · a suppressed user is skipped_suppressed WITHOUT touching the provider
 *    (the refusal path is never reached for a parked address).
 *
 * DB-free: hand-rolled structural clients (the house pattern), `sendMail`
 * mocked at the module boundary so the outbox logic is what's under test.
 */
import { describe, expect, it, vi } from 'vitest';

// The outbox imports mailConfig + sendMail from lib/mail.js. Mock the
// module so sendMail is switchable per case and mailConfig is a CONFIGURED
// provider (the refusal path needs a provider that actually answers false).
const mailState = vi.hoisted(() => ({ ok: true }));
vi.mock('../../src/lib/mail.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/lib/mail.js')>();
  return {
    ...actual,
    mailConfig: { provider: 'resend', apiKey: 'test-example-key-not-real', from: 'أُلارا <no-reply@ulara.ly>' },
    sendMail: vi.fn(async () => mailState.ok),
  };
});

import {
  sendMailForUser,
  runWeeklyDigest,
  type OutboxUser,
  type VerificationClient,
} from '../../src/modules/email/outbox.js';

const USER: OutboxUser = {
  id: 'u1',
  email: 'student@x.ly',
  emailBouncedAt: null,
  emailComplainedAt: null,
};

const MSG = { to: USER.email, subject: 'تحقق من بريدك', html: '<p/>', text: 't' };

function eventClient() {
  const events: Array<Record<string, unknown>> = [];
  return {
    events,
    client: { emailEvent: { create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { events.push(data); return data; }) } },
  };
}

describe('sendMailForUser — the refusal (failed) path', () => {
  it('provider refusal → returns "failed" and writes a SEND_FAILED event', async () => {
    mailState.ok = false;
    const { events, client } = eventClient();
    const result = await sendMailForUser(client, USER, MSG);
    expect(result).toBe('failed');
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ userId: 'u1', type: 'SEND_FAILED', detail: 'تحقق من بريدك' });
    // The event row DOES carry the address (the audit trail needs it to
    // correlate the refusal); the LOG stream is what stays pseudonymous.
    expect(events[0]).toMatchObject({ email: 'student@x.ly' });
  });

  it('provider acceptance → returns "sent" and writes NO event', async () => {
    mailState.ok = true;
    const { events, client } = eventClient();
    const result = await sendMailForUser(client, USER, MSG);
    expect(result).toBe('sent');
    expect(events).toHaveLength(0);
  });

  it('a suppressed user is skipped_suppressed WITHOUT reaching the provider', async () => {
    mailState.ok = false; // would refuse if reached — prove it is NOT reached
    const { events, client } = eventClient();
    const suppressed: OutboxUser = { ...USER, emailBouncedAt: new Date() };
    const result = await sendMailForUser(client, suppressed, MSG);
    expect(result).toBe('skipped_suppressed');
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'SEND_SKIPPED_SUPPRESSED', detail: 'hard bounce on file' });
  });

  it('an event-write failure degrades silently (best-effort, never throws)', async () => {
    mailState.ok = false;
    const client = { emailEvent: { create: vi.fn(async () => { throw new Error('db down'); }) } };
    const result = await sendMailForUser(client, USER, MSG);
    expect(result).toBe('failed'); // the refusal is still reported
  });
});

describe('runWeeklyDigest — a refusal counts as failed and the sweep continues', () => {
  function digestClient(userIds: string[]) {
    return {
      userNotificationPreference: { findMany: vi.fn(async () => userIds.map((userId) => ({ userId }))) },
      user: {
        findMany: vi.fn(async () =>
          userIds.map((id) => ({ id, email: `${id}@x.ly`, firstName: 'م', emailBouncedAt: null, emailComplainedAt: null })),
        ),
      },
      notification: {
        findMany: vi.fn(async () => [{ title: 'محاضرة', body: null }]),
      },
      emailEvent: { create: vi.fn(async () => ({})) },
    };
  }

  it('every refusal → failed for each, recipients counted, never throws', async () => {
    mailState.ok = false;
    const out = await runWeeklyDigest(digestClient(['u1', 'u2', 'u3']), new Date());
    expect(out).toMatchObject({ recipients: 3, sent: 0, skipped: 0, failed: 3 });
  });

  it('a mixed run counts sent + failed correctly', async () => {
    // First two succeed, third refuses — drive sendMail per call.
    let call = 0;
    vi.mocked((await import('../../src/lib/mail.js')).sendMail).mockImplementation(async () => {
      call += 1;
      return call <= 2; // u1, u2 sent; u3 refused
    });
    const out = await runWeeklyDigest(digestClient(['u1', 'u2', 'u3']), new Date());
    expect(out).toMatchObject({ recipients: 3, sent: 2, failed: 1 });
  });
});

// Keep the VerificationClient type referenced so the import stays honest.
export type _Unused = VerificationClient;