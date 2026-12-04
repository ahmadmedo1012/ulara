/**
 * Contract test — r393 B3: routes that start paid external work or mint
 * another account's credential carry a per-user route limiter.
 *
 * Walks the REAL router stack (same technique as route-uniqueness) and
 * checks each pinned route's own handler chain for an express-rate-limit
 * middleware (it exposes `resetKey`/`getKey`). DB-free.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/db.js', () => ({
  prisma: { $queryRaw: vi.fn() },
  withRetry: vi.fn(),
}));
vi.mock('../../src/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), fatal: vi.fn() },
}));

import { createApp } from '../../src/app.js';

type Handler = ((...a: unknown[]) => unknown) & { resetKey?: unknown; getKey?: unknown };
type Stack = Array<{
  name?: string;
  regexp?: RegExp;
  route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: Handler }> };
  handle?: { stack?: Stack };
}>;

function prefix(layer: { regexp: RegExp }): string {
  let s = layer.regexp.source.slice(1).replace(/\\\/\?\(\?=\\\/\|\$\)$/, '');
  s = s.replace(/\\(.)/g, '$1');
  return s;
}

function chains(stack: Stack, base = '', out = new Map<string, Handler[]>()): Map<string, Handler[]> {
  for (const layer of stack) {
    if (layer.name === 'router' && layer.handle?.stack) {
      chains(layer.handle.stack, base + prefix(layer as { regexp: RegExp }), out);
      continue;
    }
    if (!layer.route) continue;
    const full = base + (layer.route.path === '/' ? '' : layer.route.path);
    for (const method of Object.keys(layer.route.methods)) {
      if (method === '_method') continue;
      out.set(`${method.toUpperCase()} ${full}`, layer.route.stack.map((l) => l.handle));
    }
  }
  return out;
}

const isLimiter = (h: Handler): boolean => typeof h.resetKey === 'function' && typeof h.getKey === 'function';

describe('r393 B3 — per-route limiters on high-cost / high-trust routes', () => {
  const table = chains((createApp() as unknown as { _router: { stack: Stack } })._router.stack);

  it.each([
    'POST /api/v1/lectures/:id/transcript/generate',
    'POST /api/v1/users/:id/reset-link',
  ])('%s carries a route limiter in its own chain', (key) => {
    const chain = table.get(key);
    expect(chain, `${key} must be registered`).toBeDefined();
    expect(chain!.some(isLimiter)).toBe(true);
  });
});
