/**
 * Contract test — no Express route may be registered twice.
 *
 * The regression this pins: `live.routes.ts` and
 * `teacher-profile.routes.ts` BOTH declared `GET/POST /live/sessions` and
 * `POST /live/sessions/:id/lifecycle`. `live.routes.ts` is mounted first
 * (app.ts), so the hardened copy in teacher-profile was dead code — the
 * silently-served handler was the one without the institution pin, the
 * past-date guard and the conditional-claim race guard. Nothing failed:
 * a shadowed route is invisible to tests and to OpenAPI (which reported
 * duplicate-registration warnings nobody acted on).
 *
 * This walks the REAL router stack (the same technique as
 * `scripts/generate-openapi.ts`) and resolves mount prefixes from each
 * router layer's regexp, so the key is the path a request actually hits:
 * `METHOD /api/v1/live/sessions`.
 *
 * DB-free: `createApp()` performs no I/O (the prisma connect lives in
 * index.ts), and prisma/logger are mocked like the other HTTP suites.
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

/**
 * Recover the mount prefix of a router layer from its compiled regexp.
 * `app.use('/api/v1/auth', router)` compiles to
 * /^\/api\/v1\/auth\/?(?=\/|$)/i — the static prefix is recoverable
 * byte-exactly. Anything non-static throws: this app registers none, and
 * a silently wrong path would make this gate lie.
 */
function prefixFromLayer(layer: { regexp: RegExp }): string {
  const src = layer.regexp.source;
  if (!src.startsWith('^')) throw new Error(`Unexpected router regexp (no ^): ${src}`);
  let s = src.slice(1);
  s = s.replace(/\\\/\?\(\?=\\\/\|\$\)$/, '');
  s = s.replace(/\\(.)/g, '$1');
  if (/[()[\]{}?*+|.^$\\]/.test(s)) {
    throw new Error(`Non-static mount regexp is not supported by this gate: /${s}/`);
  }
  return s;
}

type Stack = Array<{
  name?: string;
  regexp?: RegExp;
  route?: { path: string; methods: Record<string, boolean> };
  handle?: { stack?: Stack; router?: unknown };
}>;

/** Every `METHOD /abs/path` pair the app would dispatch. */
export function collectRoutes(stack: Stack, base = '', out: string[] = []): string[] {
  for (const layer of stack) {
    if (layer.name === 'router' && layer.handle?.stack) {
      collectRoutes(layer.handle.stack, base + prefixFromLayer(layer as { regexp: RegExp }), out);
      continue;
    }
    if (!layer.route) continue; // middleware layers (helmet, limiters, 404 …)
    const path = layer.route.path;
    const full = base + (path === '/' ? '' : path);
    for (const method of Object.keys(layer.route.methods ?? {})) {
      if (method === '_method') continue;
      out.push(`${method.toUpperCase()} ${full}`);
    }
  }
  return out;
}

function appRoutes(): string[] {
  const app = createApp() as unknown as { _router: { stack: Stack } };
  return collectRoutes(app._router.stack);
}

describe('route table — single registration per (method, path)', () => {
  it('registers every method+path exactly once (a shadowed route is dead code at best, a guard bypass at worst)', () => {
    const routes = appRoutes();
    const counts = new Map<string, number>();
    for (const key of routes) counts.set(key, (counts.get(key) ?? 0) + 1);

    const duplicates = [...counts.entries()]
      .filter(([, n]) => n > 1)
      .map(([key, n]) => `${key} ×${n}`)
      .sort();

    expect(duplicates).toEqual([]);
  });

  it('keeps the live-session contract owned by exactly one router', () => {
    const routes = appRoutes();
    expect(routes).toContain('GET /api/v1/live/sessions');
    expect(routes).toContain('POST /api/v1/live/sessions');
    expect(routes).toContain('POST /api/v1/live/sessions/:id/lifecycle');
    expect(routes).toContain('POST /api/v1/live/sessions/:id/join');
  });

  it('walks a non-trivial route table (the gate would be vacuous on an empty walk)', () => {
    expect(appRoutes().length).toBeGreaterThan(300);
  });
});
