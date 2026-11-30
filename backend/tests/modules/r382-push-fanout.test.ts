/**
 * Backend unit test — r382 B3: the push seams against a mocked Expo API.
 *
 * What this pins (the two behaviors the owner steps build on):
 *  · fanOutPush (PUSH_ENABLED=true only): a DeviceNotRegistered ticket
 *    prunes its device on sight; an ok ticket becomes a PENDING receipt
 *    row; an error ticket becomes an ERROR receipt row.
 *  · checkPendingReceipts polls ONLY ok tickets: a PENDING row with a
 *    null ticketId is never sent to the Expo receipt API, stays PENDING
 *    and is never counted (it ages out via the 24h createdAt floor).
 *
 * DB-free: db.js mocked (resolvePreferences gets an empty roster =
 * house defaults, every push category ON), expo-server-sdk hoisted stub.
 * PUSH_ENABLED is flipped on the imported env object per test and
 * restored after — the production default stays off (env.ts default).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Ticket = { status: 'ok' | 'error'; id?: string; message?: string; details?: { error?: string } };

// Hoisted expo-server-sdk stub — switchable ticket map per test.
const sendTickets = new Map<string, Ticket>();
const receiptResponses = new Map<string, { status: string; message?: string; details?: { error?: string } }>();
const polledIds: string[][] = [];
vi.mock('expo-server-sdk', () => ({
  Expo: class {
    chunkPushNotifications(messages: Array<{ to: string }>) { return [messages]; }
    async sendPushNotificationsAsync(chunk: Array<{ to: string }>) {
      return chunk.map((m) => sendTickets.get(m.to) ?? { status: 'ok' as const, id: `ticket-${m.to}` });
    }
    chunkPushNotificationReceiptIds(ids: string[]) { return [ids]; }
    async getPushNotificationReceiptsAsync(ids: string[]) {
      polledIds.push([...ids]);
      return Object.fromEntries(ids.flatMap((id) => (receiptResponses.has(id) ? [[id, receiptResponses.get(id)]] : [])));
    }
  },
}));

vi.mock('../../src/db.js', () => ({
  prisma: {
    userNotificationPreference: { findMany: vi.fn(async () => []) },
    pushDevice: { findMany: vi.fn(), deleteMany: vi.fn(async () => ({ count: 1 })) },
    pushDeliveryReceipt: { createMany: vi.fn(async () => ({ count: 0 })) },
  },
  withRetry: vi.fn(),
}));

import { prisma } from '../../src/db.js';
import { env } from '../../src/env.js';
import { fanOutPush, checkPendingReceipts } from '../../src/modules/notifications/push.js';
import type { NotificationPayload } from '../../src/modules/notifications/core.js';

const pushMock = vi.mocked(prisma.pushDevice);
const receiptMock = vi.mocked(prisma.pushDeliveryReceipt);

const PAYLOAD: NotificationPayload = {
  type: 'ACADEMIC',
  icon: 'x',
  title: 'عنوان',
  body: 'نص',
  link: '/home',
};

const TWO_DEVICES = [
  { id: 'dead-1', userId: 'u1', expoToken: 'ExponentPushToken[dead]' },
  { id: 'live-1', userId: 'u2', expoToken: 'ExponentPushToken[live]' },
];

describe('fanOutPush — DeviceNotRegistered prune on sight (r382)', () => {
  beforeEach(() => {
    sendTickets.clear();
    receiptResponses.clear();
    polledIds.length = 0;
    vi.clearAllMocks();
    vi.mocked(pushMock.findMany).mockResolvedValue(TWO_DEVICES as never);
    vi.mocked(receiptMock.createMany).mockResolvedValue({ count: 2 } as never);
  });

  afterEach(() => {
    env.PUSH_ENABLED = false;
  });

  it('PUSH_ENABLED=false is a complete no-op (default off)', async () => {
    expect(env.PUSH_ENABLED).toBe(false); // the production default
    sendTickets.set('ExponentPushToken[dead]', {
      status: 'error',
      message: 'dead',
      details: { error: 'DeviceNotRegistered' },
    });
    await fanOutPush(['u1', 'u2'], PAYLOAD);
    expect(pushMock.findMany).not.toHaveBeenCalled();
    expect(pushMock.deleteMany).not.toHaveBeenCalled();
    expect(receiptMock.createMany).not.toHaveBeenCalled();
  });

  it('prunes the dead device and writes one receipt per ticket when enabled', async () => {
    env.PUSH_ENABLED = true;
    sendTickets.set('ExponentPushToken[dead]', {
      status: 'error',
      message: 'The ExponentPushToken[dead] is not registered in a production application.',
      details: { error: 'DeviceNotRegistered' },
    });
    await fanOutPush(['u1', 'u2'], PAYLOAD, { notificationIdByUser: { u1: 'n1', u2: 'n2' } });

    expect(pushMock.deleteMany).toHaveBeenCalledTimes(1);
    expect(pushMock.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['dead-1'] } } });

    const createMany = vi.mocked(receiptMock.createMany);
    expect(createMany).toHaveBeenCalledTimes(1);
    const rows = (createMany.mock.calls[0]?.[0] as { data: Array<Record<string, unknown>> }).data;
    expect(rows).toHaveLength(2);
    const dead = rows.find((r) => r.pushDeviceId === 'dead-1');
    const live = rows.find((r) => r.pushDeviceId === 'live-1');
    expect(dead?.status).toBe('ERROR');
    expect(dead?.ticketId).toBeNull();
    expect(live?.status).toBe('PENDING');
    expect(live?.ticketId).toBe('ticket-ExponentPushToken[live]');
    expect(live?.notificationId).toBe('n2');
  });

  it('a non-DeviceNotRegistered ticket error does NOT prune', async () => {
    env.PUSH_ENABLED = true;
    sendTickets.set('ExponentPushToken[live]', {
      status: 'error',
      message: 'rate limited',
      details: { error: 'TooManyRequests' },
    });
    await fanOutPush(['u1', 'u2'], PAYLOAD);
    expect(pushMock.deleteMany).not.toHaveBeenCalled();
  });
});

describe('checkPendingReceipts — polls only ok tickets (r382)', () => {
  beforeEach(() => { sendTickets.clear(); receiptResponses.clear(); polledIds.length = 0; });

  it('null-ticketId PENDING rows are never polled, never counted, stay PENDING', async () => {
    receiptResponses.set('t-ok', { status: 'ok' });
    const updates: Array<{ ids: string[]; status: string }> = [];
    const client = {
      pushDeliveryReceipt: {
        findMany: vi.fn(async () => [
          { id: 'r-null', ticketId: null, pushDeviceId: 'd-null' },
          { id: 'r-ok', ticketId: 't-ok', pushDeviceId: 'd-ok' },
        ]),
        updateMany: vi.fn(async (args: { where: { id: { in: string[] } }; data: { status: string } }) => {
          updates.push({ ids: args.where.id.in, status: args.data.status });
          return { count: args.where.id.in.length };
        }),
      },
      pushDevice: { deleteMany: vi.fn(async () => ({ count: 0 })) },
    };
    const out = await checkPendingReceipts(client, new Date());
    // Only the ok ticket was polled against the Expo receipt API.
    expect(polledIds).toEqual([['t-ok']]);
    expect(out.checked).toBe(1);
    expect(out.delivered).toBe(1);
    expect(updates).toEqual([{ ids: ['r-ok'], status: 'DELIVERED' }]);
  });

  it('an unsettled ok receipt stays PENDING for the next run (not counted)', async () => {
    // receiptResponses has no t-open → Expo never answers → skip.
    const client = {
      pushDeliveryReceipt: {
        findMany: vi.fn(async () => [{ id: 'r-open', ticketId: 't-open', pushDeviceId: 'd1' }]),
        updateMany: vi.fn(async () => ({ count: 0 })),
      },
      pushDevice: { deleteMany: vi.fn(async () => ({ count: 0 })) },
    };
    const out = await checkPendingReceipts(client, new Date());
    expect(polledIds).toEqual([['t-open']]);
    expect(out).toEqual({ checked: 0, delivered: 0, sent: 0, failed: 0, prunedDevices: 0 });
  });
});
