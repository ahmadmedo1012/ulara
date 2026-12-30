import { describe, expect, it } from 'vitest';
// @ts-expect-error plain script without types
import { summarize } from '../../scripts/ai-latency-report.mjs';

const line = (transport: string, totalMs: number, firstTokenMs?: number) =>
  JSON.stringify({ level: 30, msg: 'ai turn timing', aiTurn: { transport, outcome: 'ok', totalMs, firstTokenMs } });

describe('ai latency report', () => {
  it('groups turns, reads wrapped exports and skips unrelated lines', () => {
    const lines = [line('sse', 300, 30), line('sse', 100, 10), JSON.stringify({ message: line('sse', 200, 20) }), line('json', 50), 'not json', '{"msg":"other"}', ''];
    expect(summarize(lines)).toEqual({
      'sse/ok': { turns: 3, retries: 0, fallbacks: 0, errors: {}, firstTokenMs: { n: 3, p50: 20, p95: 30 }, totalMs: { n: 3, p50: 200, p95: 300 } },
      'json/ok': { turns: 1, retries: 0, fallbacks: 0, errors: {}, totalMs: { n: 1, p50: 50, p95: 50 } },
    });
  });

  it('totals retries, model fall-throughs and failure kinds', () => {
    const turn = (extra: object) => JSON.stringify({ aiTurn: { transport: 'sse', outcome: 'failed', ...extra } });
    expect(summarize([turn({ retries: 1, fallbacks: 2, errorKind: 'timeout' }), turn({ retries: 1, errorKind: 'timeout' })])).toEqual({
      'sse/failed': { turns: 2, retries: 2, fallbacks: 2, errors: { timeout: 2 } },
    });
  });
});
