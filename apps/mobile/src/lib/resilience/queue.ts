/**
 * resilience/queue — R334 B8: the offline action queue for exam answers.
 *
 * A student answering an exam must never lose a tap to a train tunnel.
 * While offline, answers enqueue locally (AsyncStorage); when connectivity
 * returns they flush in order. The queue is TRANSPORT-AGNOSTIC — the
 * sender is injected — and the shipped adapter (`sendAnswerViaExamsApi`)
 * is the integration point with `src/api/exams.ts`:
 *
 *   examsApi.answer(attemptId, { questionId, answerText?, choiceIndex? })
 *
 * Conflict story (documented, honest):
 *   · STABLE IDS: an item's id is `${attemptId}:${questionId}` — the
 *     natural unit the backend checkpoints. Re-answering the same
 *     question while its previous answer is still pending REPLACES it
 *     (newest-wins locally) — identical to the server's per-question
 *     latest-value semantics, so replay order cannot corrupt an attempt.
 *   · ORDER: FIFO by `enqueuedAt`.
 *   · FAILURES: a failed send stays queued with `attempts`/`lastError`
 *     recorded (surfaced honestly by the exam screen), except when the
 *     caller's `shouldDrop` marks the error permanent — dropped items
 *     are reported, never lost silently. The report also carries the
 *     per-item `sentQueueIds`/`droppedQueueIds` so the exam screen can
 *     mark sent answers saved WITHOUT treating dropped ones as saved
 *     (dropped ≠ saved). The shipped predicate
 *     (`isPermanentAnswerError` below) drops ONLY ApiError 403
 *     FORBIDDEN (attempt closed/graded/expired, wrong owner, or
 *     wrong/demoted role server-side) and 404 NOT_FOUND (attempt
 *     gone): re-sending those can never succeed. Transient failures
 *     (401 / SESSION_UNVERIFIED, offline, 5xx, 429, abort) NEVER drop.
 *     A 400 deliberately re-queues: a bad `choiceIndex` is fixable by
 *     re-answering (newest-wins replaces the queued item), so the item
 *     must survive until the student corrects it.
 *   · DEFINITIVE AUTH DEATH ABORTS THE FLUSH: when the sender throws
 *     `ApiError(UNAUTHENTICATED, …, 401)` — the exact error
 *     src/api/client.ts throws AFTER `onSessionExpired` fires
 *     clearSession on a refused refresh — the flush stops iterating
 *     (remaining items are carried over unattempted) instead of
 *     re-attempting every item against a dead session (one
 *     clearSession/sessionEpoch bump per remaining item). The
 *     writeback is then resurrection-guarded (see flushAnswers).
 *     Transient SESSION_UNVERIFIED (status 0, session kept) never
 *     aborts — existing requeue behavior for the whole queue.
 *   · SESSION BOUNDARY: clearSession wipes this queue (session.ts
 *     purge), so one user's queued payloads never sit on-device for
 *     the next account.
 *   · CONCURRENCY (slice 5): the whole queue is one JSON array under
 *     one AsyncStorage key, so every read-modify-write is serialized
 *     on a module-level promise-chain mutex (`withMutationLock`):
 *     enqueue's read+write, removeAnswer, clearAnswerQueue, and the
 *     flush's final writeback. The flush's snapshot-read and its
 *     per-item sends stay UNLOCKED (a tap must never wait up to 20s
 *     behind a POST); instead the writeback re-reads storage UNDER
 *     the lock and merges (see `mergeFlushWriteback`), so an answer
 *     enqueued mid-flush — a window of N × up-to-20s sends — survives
 *     instead of being clobbered by writeAll(survivors). The slice-4
 *     abort re-read is subsumed by that same merge: iterating the
 *     re-read storage is exactly "keep only ids still stored".
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ApiError } from "@/api/client";
import { examsApi } from "@/api/exams";

/** Storage key for the offline exam-answer queue — the ONLY spelling
 * (the retired pre-ULARA fallback was removed; a queued-but-unsent
 * answer from a dev-phase install re-sends from the exam screen). */
export const ANSWER_QUEUE_STORAGE_KEY = "ula-mobile-exam-answer-queue";

/** One queued exam answer — mirrors examsApi.answer's payload. */
export interface QueuedAnswer {
  /** Stable id: `${attemptId}:${questionId}` (conflict unit). */
  id: string;
  attemptId: string;
  questionId: string;
  /** Free-text answer (SHORT / ESSAY questions). */
  answerText?: string;
  /** Chosen choice index (MCQ / TRUE_FALSE questions). */
  choiceIndex?: number;
  /** Epoch ms — FIFO order + newest-wins tiebreak. */
  enqueuedAt: number;
  /** Flush attempts so far. */
  attempts: number;
  lastTriedAt?: number;
  lastError?: string;
}

export type AnswerInput = Pick<QueuedAnswer, "attemptId" | "questionId"> &
  Partial<Pick<QueuedAnswer, "answerText" | "choiceIndex">> & {
    /** Override `enqueuedAt` (tests / deterministic replay). */
    now?: number;
  };

/** The injected transport: send one queued answer or throw. */
export type AnswerSender = (item: QueuedAnswer) => Promise<unknown>;

export interface FlushReport {
  /** Successfully sent (and removed). */
  sent: number;
  /** Failed and re-queued with attempts/lastError updated. */
  failed: number;
  /** Dropped per `shouldDrop` (permanent failures). */
  dropped: number;
  /** Items still pending after this flush. */
  remaining: number;
  /** Stable queue ids (`${attemptId}:${questionId}`) sent this flush,
   * FIFO. Per-item detail so consumers can tell sent from dropped —
   * the exam screen marks ONLY these as saved. */
  sentQueueIds: string[];
  /** Stable queue ids dropped this flush per `shouldDrop`, FIFO.
   * Dropped is NOT saved: consumers must surface these as failed,
   * never as saved. Transient survivors appear in neither list. */
  droppedQueueIds: string[];
}

/* ── storage (private) ───────────────────────────────────────────────── */

const isQueuedAnswer = (v: unknown): v is QueuedAnswer => {
  if (!v || typeof v !== "object") return false;
  const q = v as Partial<QueuedAnswer>;
  return (
    typeof q.id === "string" &&
    typeof q.attemptId === "string" &&
    typeof q.questionId === "string" &&
    typeof q.enqueuedAt === "number" &&
    typeof q.attempts === "number"
  );
};

async function readAll(): Promise<QueuedAnswer[]> {
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY);
  } catch {
    return [];
  }
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(isQueuedAnswer)
    .sort((a, b) => a.enqueuedAt - b.enqueuedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

async function writeAll(items: QueuedAnswer[]): Promise<void> {
  try {
    await AsyncStorage.setItem(ANSWER_QUEUE_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Quota/transient native failure: the queue is best-effort durable —
    // an un-writable enqueue surfaces via the returned in-memory state
    // only for this session; we never crash the exam screen over it.
  }
}

/* ── mutation lock (slice 5) ───────────────────────────────────────────
 * Promise-chain mutex around every read-modify-write of the queue
 * blob. Jobs run FIFO in call order; a rejected job never poisons
 * the chain. IDLE FAST PATH: when nothing is in flight the job starts
 * SYNCHRONOUSLY (its first AsyncStorage call is issued before
 * `withMutationLock` returns) — slice 4's session boundary depends on
 * `clearAnswerQueue()` ISSUING its removeItem synchronously, before
 * the purge's first await (session.ts), so a contended-only chain
 * would silently defer the wipe behind a microtask and could lose
 * the race against a concurrent flush re-read. Sections must call
 * only the raw readAll/writeAll/removeItem primitives — never the
 * public locked APIs (that would deadlock) and never the sender. */
let mutationChain: Promise<void> | null = null;

function withMutationLock<T>(run: () => Promise<T>): Promise<T> {
  const result = mutationChain === null ? run() : mutationChain.then(run);
  const holder: { tail?: Promise<void> } = {};
  const settle = (): void => {
    if (mutationChain === holder.tail) mutationChain = null;
  };
  holder.tail = result.then(settle, settle);
  mutationChain = holder.tail;
  return result;
}

/* ── public API ──────────────────────────────────────────────────────── */

/**
 * Enqueue (or replace) an answer. Idempotent per (attemptId, questionId):
 * the newest answer for a question replaces any still-pending older one.
 */
export async function enqueueAnswer(input: AnswerInput): Promise<QueuedAnswer> {
  const { attemptId, questionId, answerText, choiceIndex, now } = input;
  if (!attemptId || !questionId) {
    throw new Error("enqueueAnswer: attemptId and questionId are required");
  }
  if (answerText == null && choiceIndex == null) {
    throw new Error("enqueueAnswer: an answer needs answerText or choiceIndex");
  }
  const item: QueuedAnswer = {
    id: `${attemptId}:${questionId}`,
    attemptId,
    questionId,
    ...(answerText != null ? { answerText } : {}),
    ...(choiceIndex != null ? { choiceIndex } : {}),
    enqueuedAt: now ?? Date.now(),
    attempts: 0,
  };
  // Read-modify-write INSIDE the mutation lock: two rapid concurrent
  // enqueues previously both read the same array and the second
  // writeAll clobbered the first (lost tap). Validation + item
  // construction stay outside the lock — invalid input never queues.
  return withMutationLock(async () => {
    const items = await readAll();
    const at = items.findIndex((q) => q.id === item.id);
    if (at === -1) {
      items.push(item);
    } else {
      items[at] = item;
    }
    await writeAll(items);
    return item;
  });
}

/** Read-only snapshot, FIFO by enqueuedAt (for UI + tests). */
export async function peekAnswers(): Promise<QueuedAnswer[]> {
  return readAll();
}

/** How many answers await sync (badge copy «بانتظار الإرسال: n»). */
export async function pendingAnswerCount(): Promise<number> {
  return (await readAll()).length;
}

/** Remove one queued answer by id (manual discard / test hook). */
export async function removeAnswer(id: string): Promise<void> {
  await withMutationLock(async () => {
    const items = (await readAll()).filter((q) => q.id !== id);
    await writeAll(items);
  });
}

/** Clear the whole queue (logout hygiene / tests). */
export async function clearAnswerQueue(): Promise<void> {
  // Under the same lock so a wipe can never land between a flush's
  // writeback re-read and its write (resurrection), nor be clobbered
  // by one. Idle fast path in `withMutationLock` keeps the slice-4
  // synchronous-issue ordering the session purge relies on.
  await withMutationLock(async () => {
    await AsyncStorage.removeItem(ANSWER_QUEUE_STORAGE_KEY).catch(() => undefined);
  });
}

export interface FlushOptions {
  /**
   * Mark an error PERMANANENT: the item is dropped (counted in
   * `dropped`) instead of re-queued. Default: nothing is dropped.
   */
  shouldDrop?: (error: unknown, item: QueuedAnswer) => boolean;
  /** Override `now` for deterministic lastTriedAt (tests). */
  now?: number;
}

/**
 * Definitive auth death, exactly as the shipped client throws it:
 * `onSessionExpired` fires first (→ clearSession → queue wipe +
 * sessionEpoch bump), then `ApiError("UNAUTHENTICATED", …, 401)`
 * propagates to the sender (src/api/client.ts). The transient twin
 * — SESSION_UNVERIFIED with status 0, session KEPT — is deliberately
 * NOT matched here: it must requeue, never abort the flush.
 */
const isDefinitiveAuthDeath = (error: unknown): boolean =>
  error instanceof ApiError && error.code === "UNAUTHENTICATED" && error.status === 401;

let flushInFlight: Promise<FlushReport> | null = null;

/** Field-exact equality of two stored copies of the same queue id
 * (both sides come from `readAll`, so absent-vs-undefined is already
 * normalized by the JSON round-trip). */
const isSameStoredCopy = (a: QueuedAnswer, b: QueuedAnswer): boolean =>
  a.attemptId === b.attemptId &&
  a.questionId === b.questionId &&
  a.answerText === b.answerText &&
  a.choiceIndex === b.choiceIndex &&
  a.enqueuedAt === b.enqueuedAt &&
  a.attempts === b.attempts &&
  a.lastTriedAt === b.lastTriedAt &&
  a.lastError === b.lastError;

/**
 * The flush writeback merge (slice 5), computed against a FRESH
 * `readAll()` taken under the mutation lock at writeback time:
 *
 *   · stored id NOT in the flush snapshot — enqueued mid-flush, never
 *     attempted this pass: survives untouched (no loss). On the abort
 *     path this also covers an enqueue that landed after a wipe:
 *     it is a current storage entry, not a survivor.
 *   · stored copy DIFFERS from its snapshot copy — re-answered
 *     mid-flush (newest-wins replaced it in storage): the stored
 *     newest copy survives, even if this flush already sent, dropped,
 *     or failed the snapshot copy. It re-sends next flush; the server
 *     keeps the latest per question, so no corruption.
 *   · stored copy IDENTICAL to snapshot and id in `survivors` —
 *     transient failure / unattempted tail: the survivor copy wins
 *     (it carries attempts+1/lastError). On the definitive-abort
 *     path this is slice 4's resurrection guard, unified: iterating
 *     `stored` means a survivor whose id a concurrent clearSession
 *     wipe removed never reaches this branch and is not written back.
 *   · stored copy identical and id NOT in `survivors` — sent or
 *     dropped this flush: gone for good.
 *
 * With no mid-flush mutation, `stored` equals the snapshot and the
 * result is exactly `survivors` in snapshot order — the pre-slice-5
 * writeback, byte-for-byte.
 */
function mergeFlushWriteback(
  snapshot: QueuedAnswer[],
  survivors: QueuedAnswer[],
  stored: QueuedAnswer[],
): QueuedAnswer[] {
  const snapshotById = new Map(snapshot.map((q) => [q.id, q]));
  const survivorById = new Map(survivors.map((q) => [q.id, q]));
  const merged: QueuedAnswer[] = [];
  for (const storedItem of stored) {
    const snap = snapshotById.get(storedItem.id);
    if (!snap || !isSameStoredCopy(storedItem, snap)) {
      merged.push(storedItem);
      continue;
    }
    const survivor = survivorById.get(storedItem.id);
    if (survivor) merged.push(survivor);
  }
  return merged;
}

/**
 * Flush the queue FIFO through the injected sender. Concurrent calls
 * share one run (single-flight). Failures re-queue with attempts/lastError
 * recorded; `shouldDrop` failures are dropped and reported. A
 * definitive auth death (UNAUTHENTICATED 401 — see
 * `isDefinitiveAuthDeath`) aborts the pass: remaining items are not
 * sent this flush and the writeback cannot resurrect items a
 * concurrent clearSession already wiped.
 */
export async function flushAnswers(sender: AnswerSender, options: FlushOptions = {}): Promise<FlushReport> {
  if (flushInFlight) return flushInFlight;
  flushInFlight = (async (): Promise<FlushReport> => {
    const now = () => options.now ?? Date.now();
    const report: FlushReport = { sent: 0, failed: 0, dropped: 0, remaining: 0, sentQueueIds: [], droppedQueueIds: [] };
    // Loop until a clean pass: each pass re-reads (tests may mutate), each
    // item is attempted once per flush.
    const queue = await readAll();
    const survivors: QueuedAnswer[] = [];
    for (let idx = 0; idx < queue.length; idx += 1) {
      const item = queue[idx];
      try {
        await sender(item);
        report.sent += 1;
        report.sentQueueIds.push(item.id);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (options.shouldDrop?.(error, item)) {
          report.dropped += 1;
          report.droppedQueueIds.push(item.id);
          continue;
        }
        survivors.push({
          ...item,
          attempts: item.attempts + 1,
          lastTriedAt: now(),
          lastError: message,
        });
        report.failed += 1;
        if (isDefinitiveAuthDeath(error)) {
          // STOP iterating: the session is dead and the client's bridge
          // has already fired clearSession once. Continuing would
          // re-attempt every remaining item against the dead session
          // (one clearSession/sessionEpoch bump per item). Remaining
          // items are carried over UNATTEMPTED (no attempts bump) so a
          // sender that throws definitive WITHOUT a session clear
          // behind it loses nothing; the writeback merge below decides
          // what actually survives.
          survivors.push(...queue.slice(idx + 1));
          break;
        }
      }
    }
    // Final writeback INSIDE the mutation lock (slice 5): re-read
    // storage and merge (`mergeFlushWriteback`) instead of blindly
    // writing `survivors`, so answers enqueued mid-flush survive.
    // This subsumes slice 4's abort-path resurrection guard — the
    // guard's re-read was issued after the sender threw, i.e. after
    // clearSession already issued its removeItem, so it observed the
    // wipe; the locked re-read here observes the same state (and a
    // wipe queued behind this section still lands after it, via the
    // same lock). Normal/transient flushes with no mid-flush mutation
    // merge to exactly `survivors` — historical writeback unchanged.
    const remainingItems = await withMutationLock(async () => {
      const stored = await readAll();
      const merged = mergeFlushWriteback(queue, survivors, stored);
      await writeAll(merged);
      return merged;
    });
    report.remaining = remainingItems.length;
    return report;
  })();
  try {
    return await flushInFlight;
  } finally {
    flushInFlight = null;
  }
}

/* ── the shipped sender (integration point) ──────────────────────────── */

/**
 * The shipped permanent-drop predicate for `flushAnswers` — the ONE
 * implementation the exam screen passes as `shouldDrop`, pinned by
 * the queue tests. Drops ONLY:
 *   · 404 NOT_FOUND — the attempt no longer exists server-side.
 *   · 403 FORBIDDEN — the attempt is closed/graded/expired, belongs
 *     to another student, or the signed-in user no longer holds the
 *     STUDENT role (backend `requireRole` / membership binding).
 *     Re-sending the same answer can never succeed, so the item is
 *     dropped (and counted in `FlushReport.dropped`) instead of
 *     re-sending forever on every reconnect.
 * NEVER drops transient failures: 401s (incl. SESSION_UNVERIFIED,
 * status 0), offline/NETWORK, timeouts/aborts, 429, and 5xx all
 * re-queue for the next flush. A 400 also re-queues — PINNED POLICY:
 * a bad `choiceIndex` is fixable by re-answering, and re-answering
 * replaces the queued item (newest-wins), so dropping it would lose
 * an answer the student can still correct.
 */
export function isPermanentAnswerError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 403);
}

/**
 * THE integration with src/api/exams.ts: maps a queued answer onto
 * `examsApi.answer`. Injected into `flushAnswers` by the exam screen:
 *
 *   await flushAnswers(sendAnswerViaExamsApi, {
 *     shouldDrop: isPermanentAnswerError,
 *   });
 */
export const sendAnswerViaExamsApi: AnswerSender = async (item) => {
  await examsApi.answer(item.attemptId, {
    questionId: item.questionId,
    ...(item.answerText != null ? { answerText: item.answerText } : {}),
    ...(item.choiceIndex != null ? { choiceIndex: item.choiceIndex } : {}),
  });
};
