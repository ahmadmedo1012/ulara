// Pure learning/research/quality rules extracted from learning.routes.ts (no behaviour change).

/**
 * Server-side completion rule for recorded-lecture watching (decision
 * D9, r180 threshold alignment): a client `completed:true` claim is
 * only accepted when the reported progress covers at least 95% of the
 * effective video length — min(client totalSec, lecture durationSec) —
 * and both clock values are positive. 95% (not the old 90%) so the
 * server's authority never grants attendance EARLIER than the 0.95
 * completion share the player UI shows the student and docs/02
 * documents — the three surfaces now promise one threshold. The test
 * uses integer cross-multiplication so the exact boundary (e.g. 950
 * of 1000 seconds) is never lost to float rounding. Exported for unit
 * tests.
 */
export function watchProgressCompletes(watchedSec: number, totalSec: number, durationSec: number): boolean {
  if (totalSec <= 0 || durationSec <= 0) return false;
  const effectiveLength = Math.min(totalSec, durationSec);
  return watchedSec * 100 >= effectiveLength * 95;
}

/**
 * High-water clamp for watch progress: stored watchedSec must never
 * rewind (a client bug or clock skew must not erase progress), and a
 * single tick can never claim more than the reported video length (so
 * aggregate engagement ratios can't be inflated past 100%). Exported
 * for unit tests.
 */
export function clampWatchedSec(priorWatchedSec: number | undefined, incomingSec: number, totalSec: number): number {
  const bounded = totalSec > 0 ? Math.min(incomingSec, totalSec) : incomingSec;
  return Math.max(priorWatchedSec ?? 0, bounded);
}

/**
 * Papers that may enter (or re-enter) the scan step. GRADED and PUBLISHED
 * are excluded — a graded or published paper must never be re-scanned.
 * The scan write is a conditional claim on this set (audit 15-b P1-3) so
 * a scan that finishes its seconds-long PDF extraction after a reviewer
 * graded/published the paper 409s instead of reverting the terminal
 * state. The never-written SCANNING value is excluded too: no code path
 * produces it, and a hypothetical mid-flight paper should not re-scan.
 * Exported for unit tests.
 */
export const SCANNABLE_PAPER_STATUSES = ['UPLOADED', 'CHECKS_PASSED', 'CHECKS_FAILED'] as const;

export function isPaperScannable(status: string): boolean {
  return (SCANNABLE_PAPER_STATUSES as readonly string[]).includes(status);
}

/**
 * Deterministic-feeling simulated scan results, derived from the paper id
 * hash (previously inline in the scan route; extracted for unit tests).
 * plagiarismPct lands in 3–20, aiContentPct in 4–25, both with at most one
 * decimal. Exported for unit tests.
 */
export function scanResultsFor(paperId: string): { plagiarismPct: number; aiContentPct: number; passed: boolean } {
  const seed = paperId.charCodeAt(0) + paperId.charCodeAt(2);
  const plagiarismPct = Number((((seed * 7) % 18) + 3).toFixed(1)); // 3 - 20
  const aiContentPct = Number((((seed * 11) % 22) + 4).toFixed(1)); // 4 - 25
  return { plagiarismPct, aiContentPct, passed: plagiarismPct < 15 && aiContentPct < 25 };
}

/**
 * Papers are gradeable only after the scan step has run (checks passed
 * OR failed — a failed scan can still be graded, e.g. a low grade with
 * feedback), and re-grading is allowed until the paper is published.
 * This keeps the pipeline UPLOADED → scan → grade → publish from being
 * skipped at the grade step. The grade write is a conditional claim on
 * this set (audit 15-b P1-3). Exported for unit tests.
 */
export const GRADEABLE_PAPER_STATUSES = ['CHECKS_PASSED', 'CHECKS_FAILED', 'GRADED'] as const;

export function isPaperGradeable(status: string): boolean {
  return (GRADEABLE_PAPER_STATUSES as readonly string[]).includes(status);
}

/**
 * Only a GRADED paper may be published, and publishing is one-way: a
 * PUBLISHED paper is terminal. The publish write is a conditional claim
 * on this set (audit 15-b P1-3) so two racing publishes can't
 * double-write publishedAt. Exported for unit tests.
 */
export const PUBLISHABLE_PAPER_STATUSES = ['GRADED'] as const;

export function isPaperPublishable(status: string): boolean {
  return (PUBLISHABLE_PAPER_STATUSES as readonly string[]).includes(status);
}

/**
 * Drill-down sort: ascending (worst-first — the quality office lands on
 * the courses that need attention), nulls (no data) last, ties keep the
 * query's deterministic order (Array#sort is stable in Node). Pure +
 * exported for unit tests.
 */
export function worstFirstMetricSort(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

/**
 * Stable positive seed derived from an entity id — used for estimated
 * (placeholder) metrics so a teacher's numbers never change between
 * calls, regardless of row order. Same id → same seed, always.
 * Exported for unit tests.
 */
export function stableSeed(id: string): number {
  let h = 5381;
  for (let i = 0; i < id.length; i++) h = ((h * 33) ^ id.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * The watch tick's decision, pure: the high-water clamp, the server-side
 * completion rule and the monotonic completed flag, exactly as the
 * handler computed them inline. `completed` is only the client's claim;
 * the server decides (watchProgressCompletes), and once true it stays true.
 */
export function decideWatchState(
  prior: { completed: boolean; watchedSec: number } | null | undefined,
  tick: { watchedSec: number; totalSec: number; completed?: boolean | undefined },
  durationSec: number,
): { effectiveWatchedSec: number; nextCompleted: boolean } {
  const effectiveWatchedSec = clampWatchedSec(prior?.watchedSec, tick.watchedSec, tick.totalSec);
  const earnedCompletion =
    tick.completed === true && watchProgressCompletes(effectiveWatchedSec, tick.totalSec, durationSec);
  const nextCompleted = (prior?.completed ?? false) || earnedCompletion;
  return { effectiveWatchedSec, nextCompleted };
}
