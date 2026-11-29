/**
 * r375 D — unit helpers for ADDITIVE response fields.
 *
 * The API grew with 0..100 percentages (`progressPct`, `attendancePct`),
 * milliseconds and mixed date values. Clients should not guess the unit,
 * so new fields ride NEXT TO the old ones (the old ones never change —
 * the contract suite is additive-only):
 *   · fractions are 0..1 (`xFraction`), clamped, rounded to 4 places;
 *   · durations are whole seconds (`xSeconds`);
 *   · dates are ISO-8601 UTC strings.
 */

/** 0..100 percentage → 0..1 fraction; null/NaN stay null; clamped to [0,1]. */
export function pctToFraction(pct: number | null | undefined): number | null {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return null;
  const f = Math.min(Math.max(pct / 100, 0), 1);
  return Math.round(f * 10000) / 10000;
}

/** milliseconds → whole seconds (rounded); null/NaN/negative stay null. */
export function msToSeconds(ms: number | null | undefined): number | null {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return null;
  return Math.round(ms / 1000);
}

/** Date | ISO string | epoch ms → ISO-8601 UTC; invalid or empty → null. */
export function toIsoDate(v: Date | string | number | null | undefined): string | null {
  if (v === null || v === undefined || v === '') return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
