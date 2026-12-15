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
 *   · RETRY HORIZON (slice 7): `attempts` is READ, not just recorded.
 *     A transient failure that brings attempts+1 to MAX_ATTEMPTS (10 —
 *     flush triggers are user/network events: reconnect, submit race,
 *     attempt mount; never timers, so no tight loop can burn the
 *     budget, and 10 distinct failed flushes is ample for a transient
 *     outage while bounding a permanently-failing endpoint/question)
 *     is TERMINAL for that copy: it leaves the live queue into the
 *     failed-quarantine slot (`${ANSWER_QUEUE_STORAGE_KEY}:failed`,
 *     structured JSON of the final item, ONE slot — a newer exhaustion
 *     overwrites the older quarantined item, the dead-letter policy:
 *     bounded storage wins; every exhaustion is still counted in the
 *     FlushReport and recorded as a `queue_exhausted` diagnostic).
 *     The horizon governs TRANSIENT failures only, with strict
 *     precedence permanent-drop > definitive-abort > horizon:
 *     a permanent error (403/404) drops immediately at any attempt
 *     count, and a definitive auth death (below) never exhausts —
 *     the aborting attempt is recorded on the survivor and the
 *     flush stops; the session boundary wipes the queue anyway, so
 *     quarantining against a dying session would be moot theatre.
 *     Re-answering deliberately RE-ARMS: enqueueAnswer always builds
 *     a fresh item (attempts 0), whether it replaces a live copy or
 *     the question sits in failed-quarantine (the quarantined copy is
 *     left untouched as the forensic record of the last exhaustion).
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
 *   · CORRUPTION (slice 6): an unparseable (or non-array) blob is
 *     NEVER silently discarded — `readAll` quarantines the raw bytes
 *     under the dead-letter key (ONE slot: a newer corruption
 *     overwrites the older quarantined blob — bounded storage wins
 *     over keeping every incident; the slot is a forensic copy, not
 *     an auto-replay source) and records a `queue_corrupt_quarantined`
 *     session diagnostic, then returns []. A parseable array with
 *     structurally-invalid items keeps the valid entries, drops the
 *     rest, and records ONE `queue_invalid_items_dropped` diagnostic
 *     carrying the invalid count. Both reporters are deduped per raw
 *     blob per process (repeated peeks of the same corrupt bytes do
 *     not spam the bounded diagnostic ring) and reset on a clean read
 *     or `clearAnswerQueue`. The main key is left untouched by reads:
 *     the next legitimate writeAll overwrites it only AFTER the
 *     quarantine copy exists, and the unlocked snapshot-read stays a
 *     read (no removeItem race with a concurrent enqueue).
 *   · FORMAT VERSION (slice 18, gap 9): the main key holds an
 *     envelope `{ v: 1, items: [...] }` — a bare JSON array is
 *     written by NO current code path. Reads shape-sniff: a bare
 *     array is the legacy v0 blob (validated per-item exactly as
 *     before; the first `writeAll` after an update migrates it in
 *     place to v1 under the SAME key, so the session wipe needs no
 *     second key); a `{ v: 1, items }` object reads its items; ANY
 *     other JSON shape — a future `v > 1` envelope included — takes
 *     the slice-6 corruption path verbatim (whole raw blob to the
 *     dead-letter slot + one `queue_corrupt_quarantined`
 *     diagnostic + []). Never a crash, never silent.
 *   · DURABILITY HONESTY (slice 6): `writeAll` no longer swallows a
 *     failed `setItem` — it records `queue_write_failed` and throws
 *     `QueueStorageError`. `enqueueAnswer` therefore REJECTS when the
 *     tap is not durable, so the exam screen's settle path
 *     (`applyEnqueueOutcome` in [templateId].tsx) maps it to the FAILED
 *     chip at BOTH enqueue sites, never «queued».
 *     `flushAnswers` propagates the same error from its writeback
 *     (sent items stay in storage and re-send harmlessly next flush
 *     rather than the removal being lied about); the screen's
 *     flushQueue catches it and reconciles chips from a fresh peek.
 *   · CONCURRENCY (slice 5): the whole queue is one versioned envelope
 *     under one AsyncStorage key, so every read-modify-write is serialized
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
import { recordSessionDiagnostic } from "@/lib/sessionDiagnostics";

/** Storage key for the offline exam-answer queue — the ONLY spelling
 * (the retired pre-ULARA fallback was removed; a queued-but-unsent
 * answer from a dev-phase install re-sends from the exam screen). */
export const ANSWER_QUEUE_STORAGE_KEY = "ula-mobile-exam-answer-queue";

/** On-disk format version of the main queue blob (slice 18, gap 9):
 * `{ v: 1, items: [...] }` under `ANSWER_QUEUE_STORAGE_KEY`.
 * Format 0 is the legacy bare JSON array every pre-envelope build
 * wrote — still READ (per-item validation identical), never written
 * again; the first `writeAll` migrates it in place under the same
 * key. Bump ONLY with a `readAll` branch that keeps reading every
 * older shape; a blob from a newer format is quarantined whole
 * (dead-letter + diagnostic + []), never crashed on, never silently
 * discarded. Contrast `QUERY_CACHE_BUSTER` in persistence.ts — the
 * query cache discards a mismatched blob outright (its 24h maxAge
 * re-fetch makes that safe), but queued answers are user taps with
 * no re-fetch, so an unreadable queue blob is preserved as
 * forensic evidence instead. */
export const ANSWER_QUEUE_FORMAT_VERSION = 1;

/** The serialized main-queue envelope persisted under the key. */
export interface AnswerQueueEnvelope {
  v: typeof ANSWER_QUEUE_FORMAT_VERSION;
  items: QueuedAnswer[];
}

/** Dead-letter slot for a corrupt queue blob (slice 6): the raw bytes
 * of the LAST unparseable/non-array blob, verbatim. Exactly ONE slot —
 * a newer corruption overwrites the previous quarantined blob
 * (documented policy: bounded on-device storage over an unbounded
 * incident archive; the diagnostic ring records that it happened).
 * `clearAnswerQueue` wipes it with the queue at the session boundary
 * (it holds answer payloads). */
export const ANSWER_QUEUE_DEADLETTER_STORAGE_KEY = `${ANSWER_QUEUE_STORAGE_KEY}:deadletter`;

/** Retry horizon (slice 7): a transiently-failing item is attempted at
 * most this many times before it leaves the live queue for the
 * failed-quarantine slot. 10 is the round-6 suggestion, adopted:
 * flushes fire on connectivity/submit/mount events (never timers),
 * so reaching 10 means ten separate user/network moments failed —
 * far beyond a transient outage, well within one exam session. */
export const MAX_ATTEMPTS = 10;

/** Failed-quarantine slot (slice 7): structured JSON of the LAST item
 * exhausted by the retry horizon (final attempts/lastError included).
 * Exactly ONE slot — a newer exhaustion overwrites the previous
 * quarantined item (the dead-letter policy: bounded on-device
 * storage over an archive; the FlushReport count + the
 * `queue_exhausted` diagnostic record EVERY exhaustion). NOT an
 * auto-replay source: exhausted items re-enter the live queue only
 * via a deliberate re-answer (`enqueueAnswer`, attempts reset to 0).
 * `clearAnswerQueue` wipes it with the queue at the session boundary
 * (it holds answer payloads, exactly like the dead-letter slot). */
export const ANSWER_QUEUE_FAILED_STORAGE_KEY = `${ANSWER_QUEUE_STORAGE_KEY}:failed`;

/** A queue storage write failed — the items are NOT durable. Thrown by
 * `writeAll` (and therefore by `enqueueAnswer`/`removeAnswer` and the
 * `flushAnswers` writeback) instead of the previous silent swallow:
 * callers must surface it (the exam screen shows FAILED, never
 * «queued», for a tap that did not persist). */
export class QueueStorageError extends Error {
  code: string;
  cause?: unknown;
  constructor(code: string, message: string, cause?: unknown) {
    super(message);
    this.name = "QueueStorageError";
    this.code = code;
    this.cause = cause;
  }
}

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
  /** Exhausted the retry horizon this flush (slice 7): transient
   * failures whose attempts+1 reached MAX_ATTEMPTS. Removed from
   * the live queue into the failed-quarantine slot — terminal until
   * re-answered. Counted DISTINCTLY: not in `failed` (which means
   * re-queued survivors), not in `dropped` (permanent predicate),
   * not in `remaining` (no longer live). */
  exhausted: number;
  /** Stable queue ids exhausted this flush, FIFO. Exhausted is NOT
   * saved and NOT dropped: consumers must surface these as failed
   * (like dropped), never as saved. */
  exhaustedQueueIds: string[];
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

/* Per-process dedup for the corruption reporters: `readAll` runs on
 * every peek/flush/enqueue, and the corrupt blob stays under the main
 * key until the next legitimate writeAll — without this, every peek
 * would re-quarantine and re-diagnose the same bytes and flood the
 * bounded (100) diagnostic ring. Keyed by the exact raw blob; reset
 * on a clean read (null or all-valid) and by `clearAnswerQueue`. */
let lastCorruptRawQuarantined: string | null = null;
let lastInvalidItemsRaw: string | null = null;

function resetCorruptionReporters(): void {
  lastCorruptRawQuarantined = null;
  lastInvalidItemsRaw = null;
}

/** Quarantine one corrupt blob (dead-letter slot, overwrite policy on
 * the key) + one diagnostic. Best-effort: a dead storage layer must
 * not turn a READ into a throw — the diagnostic is still recorded
 * (in-memory ring) and the write path surfaces the storage failure
 * honestly with `QueueStorageError`. */
async function quarantineCorruptBlob(raw: string): Promise<void> {
  if (lastCorruptRawQuarantined === raw) return;
  lastCorruptRawQuarantined = raw;
  try {
    await AsyncStorage.setItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY, raw);
  } catch {
    /* best-effort quarantine — see above */
  }
  recordSessionDiagnostic("queue", "queue_corrupt_quarantined", { source: "queue" });
}

/** One diagnostic per distinct raw blob carrying invalid items. */
function reportInvalidItems(raw: string, invalidCount: number): void {
  if (lastInvalidItemsRaw === raw) return;
  lastInvalidItemsRaw = raw;
  recordSessionDiagnostic("queue", "queue_invalid_items_dropped", { source: "queue", count: invalidCount });
}

async function readAll(): Promise<QueuedAnswer[]> {
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY);
  } catch {
    return [];
  }
  if (!raw) {
    resetCorruptionReporters();
    return [];
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Corruption (slice 6): quarantine BEFORE any later writeAll can
    // overwrite the blob, diagnose, then behave as an empty queue.
    // Never silently wipe — the dead-letter copy is the evidence.
    await quarantineCorruptBlob(raw);
    return [];
  }
  // Format sniff (slice 18, gap 9): a bare array is the legacy v0
  // blob; a v1 envelope reads its items; every other JSON shape —
  // a future `v > 1` envelope, a v1 envelope whose `items` is not an
  // array, or any non-array JSON — takes the slice-6 corruption
  // path verbatim (dead-letter + diagnostic + []): there are no
  // readable entries to keep, so nothing is silently lost.
  let rawItems: unknown[] | null = null;
  if (Array.isArray(parsed)) {
    rawItems = parsed;
  } else if (
    parsed !== null &&
    typeof parsed === "object" &&
    (parsed as { v?: unknown }).v === ANSWER_QUEUE_FORMAT_VERSION &&
    Array.isArray((parsed as { items?: unknown }).items)
  ) {
    rawItems = (parsed as { items: unknown[] }).items;
  }
  if (rawItems === null) {
    await quarantineCorruptBlob(raw);
    return [];
  }
  const valid = rawItems.filter(isQueuedAnswer);
  const invalidCount = rawItems.length - valid.length;
  if (invalidCount > 0) {
    // Keep the valid entries (byte-identical path for them); the
    // invalid ones are dropped LOUDLY (one diagnostic, counted) —
    // never silently filtered. The blob parsed, so any earlier
    // corruption report is stale.
    lastCorruptRawQuarantined = null;
    reportInvalidItems(raw, invalidCount);
  } else {
    resetCorruptionReporters();
  }
  return valid.sort((a, b) => a.enqueuedAt - b.enqueuedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

async function writeAll(items: QueuedAnswer[]): Promise<void> {
  try {
    // Envelope write (slice 18, gap 9): every write is format v1,
    // which also migrates a legacy v0 bare array in place.
    const envelope: AnswerQueueEnvelope = { v: ANSWER_QUEUE_FORMAT_VERSION, items };
    await AsyncStorage.setItem(ANSWER_QUEUE_STORAGE_KEY, JSON.stringify(envelope));
  } catch (error) {
    // Durability honesty (slice 6): a rejected setItem (quota/transient
    // native failure) means these items are NOT durable. Record it and
    // THROW — the previous swallow let enqueueAnswer resolve and the
    // screen show «queued» for a tap that existed nowhere. Callers map
    // QueueStorageError to the FAILED chip, never «queued».
    recordSessionDiagnostic("queue", "queue_write_failed", { source: "queue" });
    throw new QueueStorageError(
      "QUEUE_STORAGE_WRITE_FAILED",
      "answer queue storage write failed — items are not durable",
      error,
    );
  }
}

/** Persist ONE exhausted item into the failed-quarantine slot
 * (slice 7; single-slot overwrite — see the key's docblock).
 * Durability ordering mirrors slice 6's corruption doctrine: the
 * quarantine copy must exist BEFORE the live writeback can remove
 * the item, so a rejected setItem records `queue_write_failed` and
 * THROWS `QueueStorageError` — the flush rejects, the live item
 * stays queued with its pre-flush attempts, and the next flush
 * retries it rather than the removal being lied about. */
async function writeFailedQuarantine(item: QueuedAnswer): Promise<void> {
  try {
    await AsyncStorage.setItem(ANSWER_QUEUE_FAILED_STORAGE_KEY, JSON.stringify(item));
  } catch (error) {
    recordSessionDiagnostic("queue", "queue_write_failed", { source: "queue" });
    throw new QueueStorageError(
      "QUEUE_STORAGE_WRITE_FAILED",
      "answer queue failed-quarantine write failed — item stays in the live queue",
      error,
    );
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
 * The replacement is always built FRESH (attempts 0, no lastError) —
 * a deliberate re-answer re-arms the retry horizon (slice 7), whether
 * it replaces a live copy or the question currently sits in the
 * failed-quarantine slot (that forensic copy is left untouched).
 * REJECTS with `QueueStorageError` when the write is not durable
 * (slice 6) — a resolved promise means the tap IS in storage; callers
 * must never show «queued» for a rejection.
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
    resetCorruptionReporters();
    await AsyncStorage.removeItem(ANSWER_QUEUE_STORAGE_KEY).catch(() => undefined);
    // The dead-letter blob holds answer payloads too — it dies with
    // the session exactly like the live queue (slice 6).
    await AsyncStorage.removeItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY).catch(() => undefined);
    // The failed-quarantine item holds an answer payload too — same
    // session-boundary rule (slice 7).
    await AsyncStorage.removeItem(ANSWER_QUEUE_FAILED_STORAGE_KEY).catch(() => undefined);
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
 * concurrent clearSession already wiped. A failed writeback
 * `setItem` rejects with `QueueStorageError` (slice 6) instead of
 * returning a report whose `remaining` storage does not back — the
 * pre-writeback items stay stored and re-send next flush.
 *
 * Retry horizon (slice 7): failure precedence per item is
 * permanent-drop (`shouldDrop`) > definitive-auth abort > horizon
 * (attempts+1 >= MAX_ATTEMPTS → failed-quarantine, counted in
 * `exhausted`, never re-queued) > plain re-queue. The definitive
 * abort deliberately does NOT burn the item's last attempt into
 * quarantine: that attempt failed because the SESSION died, not
 * because the item is undeliverable, and the boundary wipe that
 * follows removes the queue anyway — the recorded survivor attempt
 * is the honest residue if no clearSession backs the throw.
 */
export async function flushAnswers(sender: AnswerSender, options: FlushOptions = {}): Promise<FlushReport> {
  if (flushInFlight) return flushInFlight;
  flushInFlight = (async (): Promise<FlushReport> => {
    const now = () => options.now ?? Date.now();
    const report: FlushReport = {
      sent: 0,
      failed: 0,
      dropped: 0,
      remaining: 0,
      sentQueueIds: [],
      droppedQueueIds: [],
      exhausted: 0,
      exhaustedQueueIds: [],
    };
    // Loop until a clean pass: each pass re-reads (tests may mutate), each
    // item is attempted once per flush.
    const queue = await readAll();
    const survivors: QueuedAnswer[] = [];
    // Horizon-exhausted snapshot copies + their final (attempts-bumped)
    // forms. Neither enters `survivors`, so the writeback merge removes
    // the identical stored copy exactly like a dropped item; the
    // quarantine write + diagnostic happen under the lock (below) only
    // for copies the merge actually departs.
    const exhausted: { snapshot: QueuedAnswer; final: QueuedAnswer }[] = [];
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
        const failedCopy: QueuedAnswer = {
          ...item,
          attempts: item.attempts + 1,
          lastTriedAt: now(),
          lastError: message,
        };
        if (isDefinitiveAuthDeath(error)) {
          // STOP iterating: the session is dead and the client's bridge
          // has already fired clearSession once. Continuing would
          // re-attempt every remaining item against the dead session
          // (one clearSession/sessionEpoch bump per item). Remaining
          // items are carried over UNATTEMPTED (no attempts bump) so a
          // sender that throws definitive WITHOUT a session clear
          // behind it loses nothing; the writeback merge below decides
          // what actually survives. The horizon is NOT consulted here
          // (slice 7 pin): the aborting item keeps its recorded failed
          // attempt as a live survivor — definitive death is a session
          // fact, not evidence the item is undeliverable, and the
          // boundary wipe removes the queue behind it anyway.
          survivors.push(failedCopy, ...queue.slice(idx + 1));
          report.failed += 1;
          break;
        }
        if (failedCopy.attempts >= MAX_ATTEMPTS) {
          // Retry horizon (slice 7): this transient failure reaches
          // the bound — the item leaves the live queue for the
          // failed-quarantine slot under the writeback lock below.
          // Counted `exhausted`, distinctly from `failed` (re-queued
          // survivors) and `dropped` (permanent predicate above).
          exhausted.push({ snapshot: item, final: failedCopy });
          report.exhausted += 1;
          report.exhaustedQueueIds.push(item.id);
          continue;
        }
        survivors.push(failedCopy);
        report.failed += 1;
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
      // Failed-quarantine (slice 7) BEFORE the live writeback removes
      // the items (slice-6 ordering doctrine), but only for exhausted
      // copies the merge actually departs: a stored copy identical to
      // the snapshot. A differing stored copy is a mid-flush
      // re-answer (fresh attempts-0 item) that stays live — the stale
      // snapshot copy must not be quarantined over it; a missing copy
      // was already removed/wiped by its owner. Each departing item
      // overwrites the single slot (last one wins — documented
      // policy); the diagnostic fires only after BOTH writes land, so
      // a rejected live writeback (QueueStorageError) never reports
      // an exhaustion that storage did not record.
      const storedById = new Map(stored.map((q) => [q.id, q]));
      const departing = exhausted.filter(({ snapshot }) => {
        const current = storedById.get(snapshot.id);
        return current !== undefined && isSameStoredCopy(current, snapshot);
      });
      for (const { final } of departing) {
        await writeFailedQuarantine(final);
      }
      await writeAll(merged);
      for (const { final } of departing) {
        recordSessionDiagnostic("queue", "queue_exhausted", {
          source: "queue",
          count: final.attempts,
        });
      }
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
