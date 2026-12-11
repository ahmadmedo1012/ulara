/**
 * r388 — request correlation + structured access logging.
 *
 * Every request gets a correlation id:
 *   · an inbound `X-Request-Id` is honoured only when it is short and
 *     made of a conservative character set (log-injection and header
 *     abuse are refused — an invalid value is replaced, never logged);
 *   · otherwise a UUID is generated.
 *
 * The id is echoed on `X-Request-Id` for every response (including
 * errors), attached to `req.requestId`, and carried by the one
 * structured log line emitted when the response finishes. The log line
 * deliberately contains NO query string, cookie, token, email or IP:
 *   { requestId, method, path, status, durationMs, userId? }
 * `path` is the URL path only (Express strips the query string), with
 * sensitive route parameters replaced before it is capped and sanitised.
 *
 * API responses also get `Cache-Control: no-store` unless a handler has
 * already chosen a policy: they are user-scoped and often carry personal
 * data, so an intermediary must never reuse them.
 */
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { logger } from '../../logger.js';

export const REQUEST_ID_HEADER = 'x-request-id';
export const REQUEST_ID_MAX_LENGTH = 128;
export const REQUEST_PATH_MAX_LENGTH = 200;

/** Conservative allow-list: UUIDs, trace ids, and `req-<n>` shapes pass. */
const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]{8,128}$/;

/** Return the inbound id when it is safe to echo, otherwise null. */
export function normalizeRequestId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return SAFE_REQUEST_ID.test(trimmed) ? trimmed : null;
}

// `GET /api/v1/invites/:code/validate` uses a credential as a path
// parameter. Match the raw segment (including any percent encoding),
// case-insensitively and with an optional trailing slash, like the route.
const INVITE_VALIDATION_PATH = /^\/api\/v1\/invites\/[^/]+\/validate\/?$/i;
const INVITE_VALIDATION_LOG_PATH = '/api/v1/invites/:code/validate';

/** Path only, sensitive segments replaced, control characters removed, bounded. */
export function sanitizeLogPath(path: string): string {
  // Explicit code-point filter (no control-character regex — the repo's
  // lint rule forbids one, and a suppression would be the wrong fix).
  let cleaned = '';
  for (const ch of path) {
    const code = ch.charCodeAt(0);
    if (code > 0x1f && code !== 0x7f) cleaned += ch;
  }
  if (INVITE_VALIDATION_PATH.test(cleaned)) return INVITE_VALIDATION_LOG_PATH;
  cleaned = cleaned.slice(0, REQUEST_PATH_MAX_LENGTH);
  return cleaned.length > 0 ? cleaned : '/';
}

/** Health/probe paths are logged at debug level — they are high-frequency
 * and carry no user context; business traffic stays at info. */
const QUIET_PATHS = new Set(['/api/v1/health', '/api/v1/ping', '/api/v1/status']);

export const requestContext: RequestHandler = (req, res, next) => {
  const requestId = normalizeRequestId(req.headers[REQUEST_ID_HEADER]) ?? randomUUID();
  // Capture the path NOW: Express routers rewrite req.url while mounted
  // (and do not always restore it before the finish event), so reading
  // req.path in the finish callback would log a truncated path such as
  // '/ping' instead of '/api/v1/ping'.
  const requestPath = sanitizeLogPath(req.path);
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  if (requestPath.startsWith('/api/') && !res.getHeader('Cache-Control')) {
    res.setHeader('Cache-Control', 'no-store');
  }

  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    const status = res.statusCode;
    const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : QUIET_PATHS.has(requestPath) ? 'debug' : 'info';
    logger[level](
      {
        requestId,
        method: req.method,
        path: requestPath,
        status,
        durationMs: Math.round(durationMs * 10) / 10,
        userId: req.user?.id,
      },
      'http_request',
    );
  });

  next();
};
