import { describe, expect, it } from 'vitest';
import { installSlowQueryLog } from '../slow-query.js';

type Mw = (p: { model?: string; action: string }, next: (p: { model?: string; action: string }) => Promise<unknown>) => Promise<unknown>;

function fakeClient() {
  let mw: Mw | null = null;
  return { $use: (m: Mw) => { mw = m; }, run: (p: { model?: string; action: string }, next: () => Promise<unknown>) => mw!(p, next) };
}

describe('installSlowQueryLog', () => {
  it('warns with model, action and ms when an operation is at or over the threshold', async () => {
    const c = fakeClient();
    const logs: unknown[] = [];
    let t = 0;
    installSlowQueryLog(c, { thresholdMs: 500, log: (o) => logs.push(o), now: () => t });
    await c.run({ model: 'Course', action: 'findMany' }, async () => { t += 700; return []; });
    expect(logs).toEqual([{ model: 'Course', action: 'findMany', ms: 700 }]);
  });

  it('stays silent under the threshold and returns the result untouched', async () => {
    const c = fakeClient();
    const logs: unknown[] = [];
    let t = 0;
    installSlowQueryLog(c, { thresholdMs: 500, log: (o) => logs.push(o), now: () => t });
    const out = await c.run({ model: 'User', action: 'findUnique' }, async () => { t += 20; return { id: 1 }; });
    expect(out).toEqual({ id: 1 });
    expect(logs).toEqual([]);
  });

  it('still logs a slow failing operation and rethrows the error', async () => {
    const c = fakeClient();
    const logs: unknown[] = [];
    let t = 0;
    installSlowQueryLog(c, { thresholdMs: 100, log: (o) => logs.push(o), now: () => t });
    await expect(c.run({ model: 'Exam', action: 'update' }, async () => { t += 300; throw new Error('boom'); })).rejects.toThrow('boom');
    expect(logs).toHaveLength(1);
  });

  it('never puts args or SQL in the logged fields', async () => {
    const c = fakeClient();
    const logs: Record<string, unknown>[] = [];
    let t = 0;
    installSlowQueryLog(c, { thresholdMs: 1, log: (o) => logs.push(o as Record<string, unknown>), now: () => t });
    await c.run({ model: 'User', action: 'create', ...({ args: { password: 'x' } } as object) } as never, async () => { t += 5; return null; });
    expect(Object.keys(logs[0]!).sort()).toEqual(['action', 'model', 'ms']);
  });
});
