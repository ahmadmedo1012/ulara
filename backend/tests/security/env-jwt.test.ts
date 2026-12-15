/**
 * Security regression tests (V1/V5): fail-closed env validation and
 * JWT refresh duration parsing parity.
 */
import { describe, expect, it } from 'vitest';
import { buildEnvSchema } from '../../src/env.js';
import { parseDurationMs } from '../../src/lib/jwt.js';

const BASE_ENV = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/ulara',
  JWT_ACCESS_SECRET: 'a'.repeat(40),
  JWT_REFRESH_SECRET: 'b'.repeat(40),
  STORAGE_DRIVER: 'local',
};

describe('env fail-closed checks (V5)', () => {
  it('enforces AI_PROVIDER=openai secrets even when STORAGE_DRIVER=local', () => {
    const res = buildEnvSchema(false).safeParse({
      ...BASE_ENV,
      AI_PROVIDER: 'openai',
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues.map((i) => i.message).join(' | ')).toContain(
        'AI_PROVIDER=openai requires: AI_API_KEY, AI_MODEL',
      );
    }
  });

  it('enforces MAIL_PROVIDER=resend secrets even when STORAGE_DRIVER=postgres', () => {
    const res = buildEnvSchema(false).safeParse({
      ...BASE_ENV,
      STORAGE_DRIVER: 'postgres',
      MAIL_PROVIDER: 'resend',
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues.map((i) => i.message).join(' | ')).toContain(
        'MAIL_PROVIDER=resend requires: MAIL_API_KEY, MAIL_FROM',
      );
    }
  });

  it('passes when storage/ai/mail credentials are complete', () => {
    const res = buildEnvSchema(false).safeParse({
      ...BASE_ENV,
      AI_PROVIDER: 'openai',
      AI_API_KEY: 'sk-test-key',
      AI_MODEL: 'gpt-4o-mini',
      MAIL_PROVIDER: 'resend',
      MAIL_API_KEY: 're-test-key',
      MAIL_FROM: 'no-reply@ulara.ly',
    });
    expect(res.success).toBe(true);
  });
});

describe('parseDurationMs parity with env schema (V1)', () => {
  it('supports ms and optional whitespace between number and unit', () => {
    expect(parseDurationMs('500ms')).toBe(500);
    expect(parseDurationMs('500 ms')).toBe(500);
    expect(parseDurationMs('15 m')).toBe(900_000);
    expect(parseDurationMs('7d')).toBe(7 * 86_400_000);
  });
});
