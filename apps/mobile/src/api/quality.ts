/** Quality office endpoints (QUALITY_VIEW, institution-scoped). */
import { api, get } from "./client";
import type { PageMeta, Paginated } from "./types";

/**
 * Wire shape of GET /quality/overview (backend learning.routes.ts r179:
 * prisma groupBy counts). The three group maps are keyed by enum value
 * (role / attendance status / paper status) → count; the three scalars
 * are plain counts. Values stay `unknown`-coerced at render time via
 * `numOf` (honest "—" for anything the wire did not actually send) —
 * the index signature keeps any EXTRA aggregate the backend adds later
 * flowing into the honest `rest` ledger instead of being dropped.
 */
export interface QualityOverview {
  /** role (STUDENT/TEACHER/…) → user count */
  users?: Partial<Record<string, number>>;
  /** attendance status (PRESENT/LATE/ABSENT/EXCUSED) → record count */
  attendance?: Partial<Record<string, number>>;
  /** paper status (UPLOADED/…/PUBLISHED) → count */
  papers?: Partial<Record<string, number>>;
  courses?: number;
  offerings?: number;
  lectures?: number;
  /** any aggregate added later still renders (honest ledger), never typed away */
  [k: string]: unknown;
}

/** One quality alert row (the /quality/alerts wire shape). */
export interface QualityAlertRow {
  id: string;
  severity?: string | null;
  category?: string | null;
  title?: string;
  description?: string | null;
  occurredAt?: string | null;
}

/**
 * Normalize ANY /quality/alerts answer into a Paginated page:
 *   · paged server:   { data: { alerts, counts }, meta: { limit, total, nextCursor } }
 *   · pre-paging:     { alerts, counts } or a bare array (first 20, no meta)
 * Without `meta.nextCursor` the walk simply ends (no loop on an old deploy).
 */
export function normalizeAlertsPage(body: unknown, limit: number): Paginated<QualityAlertRow> {
  const env = body as { data?: unknown; meta?: { limit?: number; total?: number; nextCursor?: string | null } } | null;
  const hasEnvelope = env !== null && typeof env === "object" && "data" in env && "meta" in env;
  const inner = hasEnvelope ? env!.data : body;
  const rows = (Array.isArray(inner) ? inner : (inner as { alerts?: QualityAlertRow[] } | null)?.alerts ?? []) as QualityAlertRow[];
  const m = hasEnvelope ? env!.meta : undefined;
  const meta: PageMeta = {
    page: 1,
    limit: m?.limit ?? limit,
    total: m?.total ?? rows.length,
    totalPages: 1,
    nextCursor: typeof m?.nextCursor === "string" ? m.nextCursor : null,
  };
  return { data: rows, meta };
}

export const qualityApi = {
  overview: () => get<QualityOverview>("/quality/overview"),
  courses: (page = 1, limit = 20) => get<unknown>("/quality/courses", { page, limit }),
  professors: (page = 1, limit = 20) => get<unknown>("/quality/professors", { page, limit }),
  engagement: () => get<unknown>("/quality/engagement"),
  curriculum: () => get<unknown>("/quality/curriculum"),
  alerts: () => get<unknown[]>("/quality/alerts"),
  /**
   * Keyset page of the alert board. "" starts the walk: the literal `?cursor=`
   * goes in the path because buildUrl drops empty query values.
   */
  alertsPage: async (cursor: string, limit = 20) =>
    normalizeAlertsPage(
      await api<unknown>(`/quality/alerts?cursor=${encodeURIComponent(cursor)}`, { method: "GET", query: { limit }, paged: true }),
      limit,
    ),
};
