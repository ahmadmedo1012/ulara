/**
 * r380 — Expo push fan-out + receipt settling, with the Expo API mocked.
 *
 * The server half was code-complete at r359; this suite pins the behaviour
 * the r380 brief asks for, DB-free:
 *
 *   - PUSH_ENABLED=false is a true no-op (no preferences read, no Expo call);
 *   - muted categories never reach Expo (the inbox row is untouched);
 *   - the message carries the deep-link `data.link` + `data.type`, the
 *     urgent-only sound, and the `alerts` channel;
 *   - a ticket `DeviceNotRegistered` prunes the device on sight;
 *   - a PENDING receipt is written for every accepted ticket, an ERROR row
 *     for every refused one;
 *   - checkPendingReceipts settles DELIVERED / FAILED and prunes the device
 *     behind a `DeviceNotRegistered` receipt;
 *   - a chunk failure never throws into the caller (best-effort law).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const sendPushNotificationsAsync = vi.fn();
const getPushNotificationReceiptsAsync = vi.fn();

vi.mock('expo-server-sdk', () => ({
  Expo: class {
    chunkPushNotifications(messages: unknown[]) {
      return [messages];
    }
    chunkPushNotificationReceiptIds(ids: string[]) {
      return [ids];
    }
    sendPushNotificationsAsync(messages: unknown[]) {
      return sendPushNotificationsAsync(messages);
    }
    getPushNotificationReceiptsAsync(ids: string[]) {
      return getPushNotificationReceiptsAsync(ids);
    }
  },
}));

vi.mock('../../src/db.js', () => ({
  prisma: {
    userNotificationPreference: { findMany: vi.fn() },
    pushDevice: { findMany: vi.fn(), deleteMany: vi.fn() },
    pushDeliveryReceipt: { createMany: vi.fn(), findMany: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
  },
  withRetry: vi.fn(),
}));

import { prisma } from '../../src/db.js';
import { env } from '../../src/env.js';
import { checkPendingReceipts, fanOutPush } from '../../src/modules/notifications/push.js';

const payload = {
  type: 'ACADEMIC' as const,
  icon: '📚',
  title: 'تذكير',
  body: 'واجب الأسبوع الأول',
  link: '/student/assignments/abc',
};

const devices = [
  { id: 'dev-1', userId: 'u-1', expoToken: 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]' },
  { id: 'dev-2', userId: 'u-2', expoToken: 'ExponentPushToken[bbbbbbbbbbbbbbbbbbbb]' },
];

beforeEach(() => {
  vi.clearAllMocks();
  env.PUSH_ENABLED = true;
  vi.mocked(prisma.userNotificationPreference.findMany).mockResolvedValue([] as never);
  vi.mocked(prisma.pushDevice.findMany).mockResolvedValue(devices as never);
  vi.mocked(prisma.pushDevice.deleteMany).mockResolvedValue({ count: 1 } as never);
  vi.mocked(prisma.pushDeliveryReceipt.createMany).mockResolvedValue({ count: 1 } as never);
  vi.mocked(prisma.pushDeliveryReceipt.updateMany).mockResolvedValue({ count: 1 } as never);
  sendPushNotificationsAsync.mockResolvedValue([
    { status: 'ok', id: 'ticket-1' },
    { status: 'ok', id: 'ticket-2' },
  ]);
});

describe('fanOutPush — the PUSH_ENABLED gate is a true no-op when off', () => {
  it('does not read preferences, devices or Expo when PUSH_ENABLED=false', async () => {
    env.PUSH_ENABLED = false;
    await fanOutPush(['u-1'], payload);
    expect(prisma.userNotificationPreference.findMany).not.toHaveBeenCalled();
    expect(prisma.pushDevice.findMany).not.toHaveBeenCalled();
    expect(sendPushNotificationsAsync).not.toHaveBeenCalled();
  });

  it('empty recipient list is a no-op even when enabled', async () => {
    await fanOutPush([], payload);
    expect(prisma.pushDevice.findMany).not.toHaveBeenCalled();
  });
});

describe('fanOutPush — preferences + payload hygiene', () => {
  it('filters a user who muted the payload category (no Expo traffic)', async () => {
    vi.mocked(prisma.userNotificationPreference.findMany).mockResolvedValue([
      {
        userId: 'u-1',
        pushUrgent: true,
        pushAcademic: false,
        pushSystem: true,
        pushSocial: true,
        emailDigest: false,
      },
    ] as never);
    await fanOutPush(['u-1'], payload);
    expect(prisma.pushDevice.findMany).not.toHaveBeenCalled();
    expect(sendPushNotificationsAsync).not.toHaveBeenCalled();
  });

  it('sends the deep-link payload, the alerts channel, and urgent-only sound', async () => {
    await fanOutPush(['u-1', 'u-2'], { ...payload, type: 'URGENT' });
    const messages = sendPushNotificationsAsync.mock.calls[0]![0] as Array<Record<string, unknown>>;
    expect(messages).toHaveLength(2);
    expect(messages[0]).toMatchObject({
      to: devices[0]!.expoToken,
      title: payload.title,
      body: payload.body,
      data: { link: payload.link, type: 'URGENT' },
      sound: 'default',
      channelId: 'alerts',
    });
  });

  it('writes one receipt per accepted ticket (PENDING with the ticket id)', async () => {
    await fanOutPush(['u-1', 'u-2'], payload, { notificationIdByUser: { 'u-1': 'n-1', 'u-2': 'n-2' } });
    const rows = vi.mocked(prisma.pushDeliveryReceipt.createMany).mock.calls[0]![0] as {
      data: Array<Record<string, unknown>>;
    };
    expect(rows.data).toHaveLength(2);
    expect(rows.data[0]).toMatchObject({
      pushDeviceId: 'dev-1',
      notificationId: 'n-1',
      ticketId: 'ticket-1',
      status: 'PENDING',
    });
  });
});

describe('fanOutPush — invalid-token pruning on sight', () => {
  it('a DeviceNotRegistered ticket deletes that device (and never the healthy one)', async () => {
    sendPushNotificationsAsync.mockResolvedValue([
      { status: 'ok', id: 'ticket-1' },
      { status: 'error', message: 'not registered', details: { error: 'DeviceNotRegistered' } },
    ]);
    await fanOutPush(['u-1', 'u-2'], payload);
    expect(prisma.pushDevice.deleteMany).toHaveBeenCalledTimes(1);
    expect(prisma.pushDevice.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['dev-2'] } } });
  });

  it('a non-DeviceNotRegistered error keeps the device (transient failures are not deletions)', async () => {
    sendPushNotificationsAsync.mockResolvedValue([
      { status: 'error', message: 'rate limited', details: { error: 'MessageRateExceeded' } },
      { status: 'ok', id: 'ticket-2' },
    ]);
    await fanOutPush(['u-1', 'u-2'], payload);
    expect(prisma.pushDevice.deleteMany).not.toHaveBeenCalled();
  });

  it('an Expo transport failure is swallowed (best-effort, caller unaffected)', async () => {
    sendPushNotificationsAsync.mockRejectedValue(new Error('network down'));
    await expect(fanOutPush(['u-1'], payload)).resolves.toBeUndefined();
  });
});

describe('checkPendingReceipts — settle + prune', () => {
  it('settles DELIVERED / FAILED and prunes the device behind DeviceNotRegistered', async () => {
    vi.mocked(prisma.pushDeliveryReceipt.findMany).mockResolvedValue([
      { id: 'r-1', ticketId: 'ticket-1', pushDeviceId: 'dev-1' },
      { id: 'r-2', ticketId: 'ticket-2', pushDeviceId: 'dev-2' },
    ] as never);
    getPushNotificationReceiptsAsync.mockResolvedValue({
      'ticket-1': { status: 'ok' },
      'ticket-2': { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
    });

    const out = await checkPendingReceipts(prisma as never);
    expect(out.checked).toBe(2);
    expect(out.delivered).toBe(1);
    expect(out.failed).toBe(1);
    expect(out.prunedDevices).toBe(1);
    expect(prisma.pushDeliveryReceipt.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['r-1'] } },
      data: { status: 'DELIVERED', checkedAt: expect.any(Date) },
    });
    expect(prisma.pushDevice.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['dev-2'] } } });
  });

  it('an unsettled ticket stays PENDING (no update for it)', async () => {
    vi.mocked(prisma.pushDeliveryReceipt.findMany).mockResolvedValue([
      { id: 'r-1', ticketId: 'ticket-1', pushDeviceId: 'dev-1' },
    ] as never);
    getPushNotificationReceiptsAsync.mockResolvedValue({});
    const out = await checkPendingReceipts(prisma as never);
    expect(out.checked).toBe(0);
    expect(prisma.pushDeliveryReceipt.updateMany).not.toHaveBeenCalled();
  });
});
