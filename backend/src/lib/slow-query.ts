/**
 * r395 — slow-query log. Wraps every Prisma operation with a timer and warns
 * when one runs longer than the threshold. Logs model, action and duration
 * only: never `args` (they carry user data) and never SQL parameters.
 * Uses the client middleware hook so the client's type is unchanged.
 */
export interface SlowQueryOptions {
  thresholdMs: number;
  log: (fields: { model?: string; action: string; ms: number }, msg: string) => void;
  now?: () => number;
}

interface MiddlewareParams {
  model?: string;
  action: string;
}
type Next = (params: MiddlewareParams) => Promise<unknown>;
interface HookTarget {
  $use: (mw: (params: MiddlewareParams, next: Next) => Promise<unknown>) => void;
}

export function installSlowQueryLog(client: unknown, opts: SlowQueryOptions): void {
  const now = opts.now ?? (() => performance.now());
  (client as HookTarget).$use(async (params, next) => {
    const t0 = now();
    try {
      return await next(params);
    } finally {
      const ms = Math.round(now() - t0);
      if (ms >= opts.thresholdMs) {
        opts.log({ model: params.model, action: params.action, ms }, '[db] slow query');
      }
    }
  });
}
