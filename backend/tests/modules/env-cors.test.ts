/**
 * r388 — CORS default allow-list per environment.
 *
 * Production is same-origin (the SPA is served by the API), so its
 * fallback must not admit a developer origin. Local dev keeps Vite.
 * An explicit CORS_ORIGINS list always wins, normalized (trailing
 * slashes stripped — the Origin header never carries one).
 */
import { describe, expect, it } from 'vitest';
import { parseCorsOrigins } from '../../src/env.js';

describe('parseCorsOrigins', () => {
  it('production defaults to the canonical origin only (no localhost)', () => {
    const origins = parseCorsOrigins(undefined, true);
    expect(origins).toEqual(['https://ulara.vercel.app']);
    expect(origins).not.toContain('http://localhost:5173');
    expect(origins).not.toContain('http://127.0.0.1:5173');
  });

  it('development keeps the Vite dev origins', () => {
    const origins = parseCorsOrigins(undefined, false);
    expect(origins).toContain('https://ulara.vercel.app');
    expect(origins).toContain('http://localhost:5173');
    expect(origins).toContain('http://127.0.0.1:5173');
  });

  it('an explicit list wins in both environments, normalized', () => {
    expect(parseCorsOrigins('https://a.example/, https://b.example', true)).toEqual([
      'https://a.example',
      'https://b.example',
    ]);
    expect(parseCorsOrigins('https://a.example', false)).toEqual(['https://a.example']);
  });

  it('an empty explicit list falls back to the environment default', () => {
    expect(parseCorsOrigins('  ,  ', true)).toEqual(['https://ulara.vercel.app']);
    expect(parseCorsOrigins('', false)).toContain('http://localhost:5173');
  });
});
