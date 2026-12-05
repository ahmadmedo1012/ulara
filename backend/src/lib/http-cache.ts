/**
 * r395 — revalidation for public, PII-free GETs.
 *
 * API responses default to `Cache-Control: no-store` (requestContext): they
 * are user-scoped. A handler whose anonymous response carries no personal
 * data can opt in here: `public, no-cache` lets clients and CDNs keep a copy
 * but forces a revalidation each time, and Express already attaches a weak
 * ETag to `res.json`, so an unchanged body answers 304 with no payload.
 * Same body, same status for a first fetch; authenticated callers are never
 * opted in (their response may differ by institution or role).
 */
import type { Request, Response } from 'express';

export function allowPublicRevalidation(req: Request, res: Response): void {
  if (req.user) return;
  res.setHeader('Cache-Control', 'public, no-cache');
  res.vary('Authorization');
  res.vary('Cookie');
}
