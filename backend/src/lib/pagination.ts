import { z } from 'zod';

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  q: z.string().trim().max(120).optional(),
});

export const buildMeta = (page: number, limit: number, total: number) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

// r395 — optional keyset (cursor) paging, additive next to page/limit.
// `?cursor=` (empty) starts a cursor walk; `?cursor=<last id>` continues it.
// Without the param nothing changes: same skip/take, same meta, no nextCursor.
export const cursorPaginationSchema = paginationSchema.extend({
  cursor: z.string().trim().max(64).optional(),
});

/** Prisma paging args for either mode. Cursor mode reads one extra row to learn if more exist. */
export interface PageWindow {
  skip?: number;
  take: number;
  cursor?: { id: string };
}

export function pageWindow(opts: { page: number; limit: number; cursor?: string | undefined }): PageWindow {
  const { page, limit, cursor } = opts;
  if (cursor === undefined) return { skip: (page - 1) * limit, take: limit };
  if (cursor === '') return { take: limit + 1 };
  return { cursor: { id: cursor }, skip: 1, take: limit + 1 };
}

/** Trim the look-ahead row and compute meta. `nextCursor` appears only in cursor mode. */
export function pageResult<T extends { id: string }>(
  rows: T[],
  opts: { page: number; limit: number; cursor?: string | undefined },
  total: number,
) {
  const meta = buildMeta(opts.page, opts.limit, total);
  if (opts.cursor === undefined) return { rows, meta };
  const hasMore = rows.length > opts.limit;
  const page = hasMore ? rows.slice(0, opts.limit) : rows;
  return { rows: page, meta: { ...meta, nextCursor: hasMore ? page[page.length - 1]!.id : null } };
}

/**
 * Keyset window over an already-ordered in-memory list (derived feeds with
 * no table behind them, e.g. quality alerts). `cursor` is the id of the last
 * row the client holds ('' = start). An unknown cursor id restarts from the
 * top rather than failing, so a feed that shifted between calls stays usable.
 */
export function idWindow<T extends { id: string }>(
  rows: T[],
  opts: { cursor: string; limit: number },
): { rows: T[]; nextCursor: string | null } {
  const at = opts.cursor === '' ? -1 : rows.findIndex((r) => r.id === opts.cursor);
  const start = at + 1;
  const page = rows.slice(start, start + opts.limit);
  const more = start + opts.limit < rows.length;
  return { rows: page, nextCursor: more && page.length > 0 ? page[page.length - 1]!.id : null };
}
