import type { PrismaClient } from '@prisma/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({
  ensure: vi.fn(async () => 1),
  catalogs: vi.fn(async () => undefined),
  mirror: vi.fn(async () => undefined),
  appointments: vi.fn(async () => undefined),
}));

vi.mock('../../src/modules/auth/test-accounts.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/modules/auth/test-accounts.js')>()),
  ensureTestAccounts: calls.ensure,
}));
vi.mock('../../prisma/seed-r352-catalogs.js', () => ({
  ensureR352Catalogs: calls.catalogs,
  backfillOrgUnitsFromLegacy: calls.mirror,
  backfillLegacyAppointments: calls.appointments,
}));

import { seedDatabase } from '../../prisma/seed.js';
import { seedDemoR330 } from '../../prisma/seed-demo-r330.js';
import { seedPilotCohort } from '../../prisma/seed-pilot.js';

function fakeDb(existingUsers = 0) {
  const count = vi.fn(async () => existingUsers);
  const started = new Error('fixture reached its first write');
  const upsert = vi.fn(async () => { throw started; });
  return { prisma: { user: { count }, institution: { upsert } } as unknown as PrismaClient, count, upsert, started };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('VERCEL', undefined);
  vi.stubEnv('VERCEL_ENV', undefined);
  vi.stubEnv('ULARA_SEED_FORCE', undefined);
  vi.stubEnv('ULARA_TEST_ACCOUNTS_PRODUCTION_DEMO', undefined);
});
afterEach(() => vi.unstubAllEnvs());

function expectReferenceOrder() {
  expect(calls.catalogs).toHaveBeenCalledTimes(1);
  expect(calls.mirror).toHaveBeenCalledTimes(1);
  expect(calls.appointments).toHaveBeenCalledTimes(1);
  expect(calls.catalogs.mock.invocationCallOrder[0]).toBeLessThan(calls.mirror.mock.invocationCallOrder[0]!);
  expect(calls.mirror.mock.invocationCallOrder[0]).toBeLessThan(calls.appointments.mock.invocationCallOrder[0]!);
}

describe('demo seed entrypoints', () => {
  it.each([0, 5])('runs only reference operations in production, regardless of current user count (%s)', async (users) => {
    vi.stubEnv('NODE_ENV', 'production');
    const { prisma, count, upsert } = fakeDb(users);
    await seedDatabase(prisma);
    expect(count).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
    expect(calls.ensure).not.toHaveBeenCalled();
    expectReferenceOrder();
  });

  it('routes opted-in production through the canonical demo seeder only', async () => {
    vi.stubEnv('VERCEL', '1');
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('ULARA_TEST_ACCOUNTS_PRODUCTION_DEMO', '1');
    const { prisma, upsert } = fakeDb();
    await seedDatabase(prisma);
    expect(calls.ensure).toHaveBeenCalledExactlyOnceWith(prisma);
    expect(upsert).not.toHaveBeenCalled();
    expectReferenceOrder();
  });

  it('refuses forced production, including a Vercel runtime without an environment name, before any DB work', async () => {
    vi.stubEnv('VERCEL', '1');
    vi.stubEnv('ULARA_SEED_FORCE', '1');
    vi.stubEnv('ULARA_TEST_ACCOUNTS_PRODUCTION_DEMO', '1');
    const { prisma, count, upsert } = fakeDb();
    await expect(seedDatabase(prisma)).rejects.toThrow('Forced demo seeding is not allowed in production');
    for (const operation of [count, upsert, ...Object.values(calls)]) expect(operation).not.toHaveBeenCalled();
  });

  it.each([seedDemoR330, seedPilotCohort])('refuses an independently called legacy fixture pack in production despite the canonical opt-in', async (seed) => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ULARA_TEST_ACCOUNTS_PRODUCTION_DEMO', '1');
    const dbAccess = vi.fn();
    const prisma = new Proxy({}, { get: dbAccess }) as PrismaClient;
    await expect(seed(prisma)).rejects.toThrow('demo seed is not allowed in production');
    expect(dbAccess).not.toHaveBeenCalled();
  });

  it('preserves the fresh development fixture path', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const { prisma, count, upsert, started } = fakeDb();
    await expect(seedDatabase(prisma)).rejects.toBe(started);
    expect(count).toHaveBeenCalledTimes(1);
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it('preserves the established disposable database path without overwriting the fixture corpus', async () => {
    const { prisma, upsert } = fakeDb(5);
    await seedDatabase(prisma);
    expect(calls.ensure).toHaveBeenCalledExactlyOnceWith(prisma);
    expect(upsert).not.toHaveBeenCalled();
    expectReferenceOrder();
  });
});
