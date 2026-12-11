import { afterEach, describe, expect, it, vi } from 'vitest';

// Make this a pure test of tracked defaults and synthetic operator input.
vi.mock('dotenv/config', () => ({}));

async function readPushFlag(value: string | undefined) {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('DATABASE_URL', 'postgresql://example.test/fixture');
  vi.stubEnv('JWT_ACCESS_SECRET', 'a'.repeat(32));
  vi.stubEnv('JWT_REFRESH_SECRET', 'b'.repeat(32));
  vi.stubEnv('STORAGE_DRIVER', 'local');
  vi.stubEnv('PUSH_ENABLED', value);
  const { env } = await import('../../src/env.js');
  return env.PUSH_ENABLED;
}

afterEach(() => vi.unstubAllEnvs());

describe('PUSH_ENABLED environment switch', () => {
  it.each([undefined, '', '  ', 'false', '0', 'NO', 'off', 'n', 'disabled', 'typo'])(
    'keeps push off for %s',
    async (value) => expect(await readPushFlag(value)).toBe(false),
  );
  it.each(['true', '1', 'YES', 'on', 'y', 'enabled', ' TRUE '])(
    'turns push on for explicit %s',
    async (value) => expect(await readPushFlag(value)).toBe(true),
  );
});
