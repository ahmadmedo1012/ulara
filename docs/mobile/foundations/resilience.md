# Mobile resilience — the offline exam-answer queue and the persisted query cache

This document describes the **as-built** resilience contract of the mobile app: the
offline exam-answer queue (`apps/mobile/src/lib/resilience/queue.ts`), the TanStack
query-cache persister it is usually read beside
(`apps/mobile/src/lib/resilience/persistence.ts`), and the transport/session behavior
in `apps/mobile/src/api/client.ts` and `apps/mobile/src/auth/session.ts` that the queue
depends on. Every statement below is implemented at the cited site and pinned by the
suites listed in [Tests](#tests). Where the code enforces a rule, the doc names the
enforcement; nothing here is aspirational.

The governing idea: a student answering an exam must never lose a tap to a train
tunnel — and must never be told an answer is saved when it is not. The queue is
therefore **durable-first** (a resolved enqueue means the tap is in storage),
**loud on every loss path** (dropped, quarantined, exhausted, and non-durable are all
counted and reported, never silent), and **session-bound** (nothing queued outlives
the session that produced it).

## 1. The queue item

One queued answer (`QueuedAnswer` in `queue.ts`):

| Field | Meaning |
| --- | --- |
| `id` | Stable id `` `${attemptId}:${questionId}` `` — the conflict unit the backend checkpoints per question. |
| `attemptId`, `questionId` | The exam attempt and question the answer belongs to. |
| `answerText?` | Free-text answer (short/essay questions). |
| `choiceIndex?` | Chosen choice index (MCQ / true-false questions). |
| `enqueuedAt` | Epoch ms — FIFO order and the newest-wins tiebreak basis. |
| `attempts` | Flush attempts recorded so far (drives the retry horizon, §6). |
| `lastTriedAt?`, `lastError?` | When the last failed flush ran, and its error message. |

Rules enforced by `enqueueAnswer` / `readAll`:

- **Newest wins.** Re-answering a question whose previous answer is still pending
  replaces the queued copy in place — identical to the server's per-question
  latest-value semantics, so replay order cannot corrupt an attempt.
- **Re-answering always re-arms.** The replacement is built fresh (`attempts: 0`, no
  `lastError`/`lastTriedAt`), whether it replaces a live copy or the question sits in
  failed-quarantine (§6) — the quarantined forensic copy is left untouched.
- **FIFO.** Reads sort by `enqueuedAt` ascending, with `id` as the lexicographic
  tiebreak (`readAll`).
- **Validation at enqueue:** `attemptId` and `questionId` are required, and an answer
  needs `answerText` or `choiceIndex`; invalid input throws before anything queues.
- **Structural validation at read:** an item is valid iff `id`, `attemptId`, and
  `questionId` are strings and `enqueuedAt` and `attempts` are numbers
  (`isQueuedAnswer`). Optional fields are not type-checked on read.

## 2. Storage layout

All state lives in AsyncStorage. Three keys, all derived from one base:

| Key | Contents |
| --- | --- |
| `ula-mobile-exam-answer-queue` (`ANSWER_QUEUE_STORAGE_KEY`) | The live queue, as the format-v1 envelope `{ v: 1, items: [...] }` (§8). |
| `ula-mobile-exam-answer-queue:deadletter` (`ANSWER_QUEUE_DEADLETTER_STORAGE_KEY`) | The raw bytes of the **last** unreadable blob, verbatim (one slot; a newer corruption overwrites). A forensic copy, never an auto-replay source. |
| `ula-mobile-exam-answer-queue:failed` (`ANSWER_QUEUE_FAILED_STORAGE_KEY`) | Structured JSON of the **last** item exhausted by the retry horizon, final `attempts`/`lastError` included (one slot; a newer exhaustion overwrites). Never auto-replayed. |

Both quarantine slots hold answer payloads, so both die with the session (§7).

### 2.1 Read path (`readAll`)

Reads shape-sniff the stored blob (`ANSWER_QUEUE_FORMAT_VERSION = 1`):

| Stored value | Result |
| --- | --- |
| Missing / empty, or `getItem` throws | `[]` (reporters reset on a clean empty read). |
| Bare JSON array (legacy format v0) | Items validated per-item exactly as v1; the first later write migrates the blob to v1 in place. |
| `{ v: 1, items: [...] }` | `items` validated per-item (below). |
| Unparseable JSON | Whole raw blob → dead-letter slot + one `queue_corrupt_quarantined` diagnostic, then `[]`. |
| Any other JSON shape — including a future `{ v: >1, ... }` envelope or `{ v: 1 }` with non-array `items` | Same corruption path: dead-letter + diagnostic + `[]`. Never a crash, never silent. |

Per-item validation of a readable array/envelope: structurally valid entries are kept;
invalid entries are dropped **loudly** — one `queue_invalid_items_dropped` diagnostic
carrying the invalid count (`count` field), and no dead-letter write (a parseable blob
with some bad items is not corruption of the whole).

Reporter discipline: both corruption reporters are deduped **per distinct raw blob per
process** (repeated peeks of the same corrupt bytes do not spam the bounded diagnostic
ring) and reset on a clean read or `clearAnswerQueue`. The dead-letter write itself is
best-effort (a dead storage layer must not turn a read into a throw; the diagnostic is
still recorded in memory).

Reads never write the main key, except the dead-letter copy on corruption. The main
key is left untouched until the next legitimate `writeAll`, which overwrites it only
after any quarantine copy exists — and an ordinary snapshot read stays a read (no
`removeItem` race with a concurrent enqueue).

### 2.2 Write path (`writeAll`, `writeFailedQuarantine`)

- Every write to the main key is the v1 envelope — no current code path writes a bare
  array.
- **Durability honesty.** A rejected `setItem` (quota, transient native failure)
  records `queue_write_failed` and **throws `QueueStorageError`**
  (`code: "QUEUE_STORAGE_WRITE_FAILED"`, original error kept as `cause`). It is never
  swallowed:
  - `enqueueAnswer` rejects, and the exam screen maps the rejection to the FAILED
    chip at both enqueue sites (offline plan and direct-send-failure fallback) via
    `applyEnqueueOutcome` in `app/student/online-exams/[templateId].tsx` — a tap that
    did not persist is never shown as «queued».
  - `flushAnswers` propagates the error from its writeback: the pre-writeback items
    stay in storage and re-send harmlessly on the next flush, rather than the removal
    being lied about. The screen's `flushQueue` catches `QueueStorageError`,
    reconciles chips from a fresh peek, fires no «synced» toast, and lets submit
    proceed on server truth.
- **Quarantine-before-removal ordering.** When an item exhausts its retry horizon, the
  failed-quarantine copy is written *before* the live writeback can remove the item. A
  rejected quarantine write throws `QueueStorageError`, the flush rejects, the item
  stays live with its pre-flush `attempts`, and no `queue_exhausted` diagnostic fires
  (the diagnostic is recorded only after both writes land).

## 3. Queue lifecycle and flush triggers

```
answer tap ──offline──▶ enqueueAnswer ──▶ AsyncStorage (v1 envelope)
    │
    └──online──▶ direct send ──failure──▶ enqueueAnswer (fallback park)
                                            │
flush trigger (§3.1) ──▶ flushAnswers ──▶ per-item send via examsApi.answer
                         ├─ sent      → removed, id in sentQueueIds
                         ├─ permanent → dropped, id in droppedQueueIds (§5)
                         ├─ transient → re-queued, attempts+1 / lastError recorded
                         ├─ exhausted → failed-quarantine slot (§6)
                         └─ definitive auth death → flush aborts (§5.2)
                                            │
                         writeback (locked re-read + merge, §4)
```

`flushAnswers(sender, options)` is transport-agnostic: the sender is injected. The
shipped sender (`sendAnswerViaExamsApi`) maps a queued item onto `examsApi.answer`
(`POST /exams/attempts/:attemptId/answer` with `{ questionId, answerText?, choiceIndex? }`),
and the shipped screen passes `isPermanentAnswerError` as `shouldDrop`. Concurrent
flush calls are **single-flight**: they share one run and one report.

The `FlushReport` carries both counts and per-item id lists, in FIFO order:
`sent`/`sentQueueIds`, `failed` (re-queued survivors), `dropped`/`droppedQueueIds`
(permanent predicate), `exhausted`/`exhaustedQueueIds` (retry horizon — distinctly
counted, in neither `failed` nor `dropped` nor `remaining`), and `remaining` (items
still live after the flush). Transient survivors appear in **neither** per-item list.
The exam screen reconciles chips from these lists only: only `sentQueueIds` enter the
saved set; dropped and exhausted ids enter the failed set; survivors stay queued.
Dropped ≠ saved, exhausted ≠ saved.

### 3.1 Trigger set

No timer drives `flushAnswers`. The triggers are events, all seated in the exam
screen (`ExamNetGate`, mounted only while an attempt runs, plus the submit path):

1. **Reconnect.** Connectivity flipping offline→online flushes, and announces
   («تمت مزامنة إجاباتك المحفوظة» toast) when something actually sent.
2. **Once per attempt.** The first online-and-verified pass for an attempt flushes
   even without a reconnect edge (`flushedRef`) — a relaunch with a resumed attempt
   may still hold queued answers from before.
3. **Session recovery.** The unverified→verified transition (§5.2) while online
   flushes, without announcing (the ladder can succeed on a steady online line;
   connectivity did not necessarily return, and the reconnect flush owns that toast).
   The gate subscribes to the transition (`subscribeSessionUnverified` in
   `client.ts`) rather than polling, because a recovery produces no NetInfo change
   to re-render on.
4. **Submit race.** `submitAttempt` first settles in-flight direct saves (bounded by
   `SUBMIT_FLUSH_MS` = 10s), then races `flushQueue(attemptId, false)` against the
   same 10s bound before calling `examsApi.submit`. A flush that loses the race does
   not block submit; unflushed queued copies remain for the next flush.

Guard on triggers 1–3: **never flush while offline, and never while the session is
unverified** — the sends would burn attempts against an access token the server has
not re-minted. A recovery that lands while offline is not lost: the later reconnect
flushes then.

## 4. Concurrency: the mutation lock and the writeback merge

The whole queue is one blob under one key, so every read-modify-write is serialized on
a module-level promise-chain mutex (`withMutationLock`): enqueue's read+write,
`removeAnswer`, `clearAnswerQueue`, and the flush's final writeback. Jobs run FIFO in
call order; a rejected job never poisons the chain. **Idle fast path:** when nothing is
in flight the job starts synchronously (its first AsyncStorage call is issued before
`withMutationLock` returns) — the session purge relies on `clearAnswerQueue()` issuing
its `removeItem` synchronously, before the purge's first await (§7).

The flush's snapshot read and its per-item sends stay **unlocked** — a tap must never
wait up to 20s (the per-request timeout in `client.ts`) behind a POST. Instead the
writeback, under the lock, re-reads storage and merges (`mergeFlushWriteback`) against
the snapshot it sent from:

- Stored id **not in the snapshot** — enqueued mid-flush, never attempted this pass:
  survives untouched. (On the abort path this also covers an enqueue that landed after
  a wipe: it is a current storage entry, not a survivor.)
- Stored copy **differs from its snapshot copy** — re-answered mid-flush: the stored
  newest copy survives, even if this flush already sent, dropped, or failed the
  snapshot copy. It re-sends next flush; the server keeps the latest per question.
- Stored copy **identical** to the snapshot and in `survivors`: the survivor copy wins
  (it carries `attempts+1`/`lastError`). On the definitive-abort path this is the
  resurrection guard, unified: iterating the re-read `stored` means a survivor whose
  id a concurrent `clearSession` wipe removed is never written back.
- Stored copy identical and **not** in `survivors` — sent, dropped, or exhausted this
  flush: gone for good.

With no mid-flush mutation the merge result is exactly `survivors` in snapshot order.
Exhausted items are quarantined under the same lock, but only for copies the merge
actually departs (a differing stored copy is a mid-flush re-answer that stays live and
must not be quarantined over).

## 5. Failure classification

Per item, failure precedence is strict: **permanent-drop > definitive-auth abort >
retry horizon > plain re-queue**.

### 5.1 The drop predicate (`isPermanentAnswerError`)

Drops **only** `ApiError` 403 and 404:

- **404 NOT_FOUND** — the attempt no longer exists server-side.
- **403 FORBIDDEN** — the attempt is closed/graded/expired, belongs to another
  student, or the signed-in user no longer holds the STUDENT role. Re-sending the
  same answer can never succeed.

Everything else re-queues, including **400** — pinned policy: a bad `choiceIndex` is
fixable by re-answering, and re-answering replaces the queued item (newest-wins), so
the item must survive until the student corrects it. Also re-queued: 401s (including
transient `SESSION_UNVERIFIED`, status 0), offline/NETWORK, timeouts/aborts, 429, 5xx,
and any non-`ApiError` throw. Dropped items are counted and reported
(`droppedQueueIds`), never lost silently.

### 5.2 Definitive auth death vs transient session failure

Two different 401-shaped facts, opposite handling — both are facts about the
**session**, not about the item:

- **Definitive** (`ApiError("UNAUTHENTICATED", …, 401)` — exactly what `client.ts`
  throws *after* `onSessionExpired` fires `clearSession` on a refused refresh): the
  flush **stops iterating**. The aborting item is recorded as a survivor with its
  attempt bumped; the remaining tail is carried over unattempted (no `attempts`
  bump); `failed` increments by one for the aborting item. Continuing would re-attempt
  every remaining item against a dead session — one session clear per item. The
  writeback merge (§4) then guarantees nothing a concurrent session wipe removed is
  resurrected.
- **Transient** (`ApiError("SESSION_UNVERIFIED", …, 0)`, session kept): never aborts,
  never drops. The item re-queues with its attempt recorded and later items in the
  same flush still send.

On the client side (`client.ts`), a failed token refresh is classified the same way:
401/403 from `/auth/refresh` — or no refresh cookie at all — is **definitive** (the
server refused the credential; only this ends the session). A thrown fetch
(offline/DNS/TLS), a 15s abort, a 5xx (cold start, deploy in flight), a 429 (auth
rate limiter), or an unparseable 2xx body is **transient**: the session is kept, the
caller gets the recoverable `SESSION_UNVERIFIED` error, and a bounded ladder
(1.5s, 4s, 10s — one timer in flight, `unref`'d) re-attempts on its own. Foreground
(`AppState` active) and connectivity regain re-arm it via `retrySessionRefresh`
(`useSessionRecovery`), which is a no-op unless the session is unverified. If the
ladder runs out, the session **stays kept and unverified** (`refresh_ladder_exhausted`
diagnostic) — it is never ended on a transient.

## 6. Retry horizon (`MAX_ATTEMPTS = 10`)

`attempts` is read, not just recorded. A **transient** failure that brings
`attempts + 1` to `MAX_ATTEMPTS` (10) is terminal for that copy: it leaves the live
queue into the failed-quarantine slot (§2), is counted in `exhausted`/`exhaustedQueueIds`,
and records one `queue_exhausted` diagnostic (`count` = the item's final attempts) per
exhaustion — every exhaustion is remembered in the diagnostic ring even though the
single slot keeps only the last item. Ten is ten separate user/network moments (flushes
fire on reconnect/submit/mount/recovery events, §3.1 — never timers, so no tight loop
can burn the budget): far beyond a transient outage, well within one exam session, and
bounding a permanently-failing endpoint/question.

Precedence pins (all tested):

- A permanent 403/404 drops immediately at **any** attempt count — including as the
  would-be 10th attempt. The horizon never outranks the drop predicate.
- A definitive auth death on the would-be 10th attempt does **not** exhaust: the
  attempt *is* recorded on the live survivor (`attempts` reaches 10 in storage), but
  no quarantine happens. Session death is not evidence the item is undeliverable, and
  the session-boundary wipe (§7) removes the queue behind it anyway — quarantining
  against a dying session would be moot theatre.
- Re-answering re-arms (§1): a fresh live item with `attempts: 0` sends normally; the
  quarantined copy remains as the forensic record of the last exhaustion until a newer
  exhaustion overwrites it or the session boundary wipes it.

## 7. Session boundary wipe

`clearSession` (`auth/session.ts`) purges cached server state and the exam-answer
queue together (`purgeCachedServerState`): the in-memory query cache is cleared, the
persisted query cache is removed, and `clearAnswerQueue()` removes **all three queue
keys** (main envelope, dead-letter, failed-quarantine) and resets the corruption
reporters. The same purge runs when a *different* account establishes a session
(`setSession`), so one user's queued payloads never sit on-device or replay under the
next account.

Ordering: `clearAnswerQueue()` is **issued synchronously**, before the purge's first
await — the mutation lock's idle fast path (§4) issues its `removeItem` immediately, so
even a fire-and-forget purge lands before any concurrent flush can re-read storage; the
flush's locked writeback re-read then observes the wipe and cannot resurrect (§4). If
the lock is contended the wipe queues behind the in-flight section and lands right
after it — the same lock makes both orders safe. The purge never rejects (every leg is
caught individually), so a storage failure can never block session teardown; a resolved
`clearSession` guarantees the ending session's queue payloads are off-device before the
next login can begin.

## 8. Format versioning (the envelope)

Every format change to the queue blob is gated by the same three rules:

1. **Read every older shape.** v0 (bare array, written by every pre-envelope build) and
   v1 are readable today, per-item validation identical. Writes are always the current
   version, so a legacy blob migrates in place on the first post-update write — under
   the **same key**, which is why the session wipe needs no second key to clear.
2. **A newer shape is quarantined whole, never crashed on, never silently
   discarded.** A `{ v: >1, ... }` blob — e.g. written by a newer build, then opened by
   this one — takes the §2.1 corruption path verbatim: raw blob to the dead-letter
   slot, one `queue_corrupt_quarantined` diagnostic, queue reads as empty. The main key
   is left untouched by reads, so re-upgrading later reads the newer blob's successor
   state honestly (a write in the older build overwrites the main key with its own
   format — the dead-letter copy remains the forensic record either way).
3. **Bumping the version means adding a read branch, not replacing one**
   (`ANSWER_QUEUE_FORMAT_VERSION` in `queue.ts`). Bumping without one would turn every
   on-device queue into dead-letter evidence instead of answers.

Contrast the query cache (§9): it *discards* a mismatched blob outright. That is safe
there because a 24h `maxAge` re-fetch makes the data recoverable. Queued answers are
user taps with no re-fetch — an unreadable queue blob is evidence to preserve, not
cache to drop.

## 9. The persisted query cache (sibling contract)

`persistence.ts` persists the TanStack query cache under
`ula-mobile-query-cache` as `{ buster, timestamp, clientState }`:

- **Buster.** `QUERY_CACHE_BUSTER` (`"r334-v1"`) is the cache-shape version. A restored
  blob whose buster differs is deleted and never hydrated.
- **Max age.** `QUERY_CACHE_MAX_AGE_MS` (24h): older persisted caches are deleted on
  restore — stale offline data served as fresh would be a lie, not resilience.
- **Shape validation.** A blob that is not an object with a string `buster`, numeric
  `timestamp`, and a `clientState` is removed and treated as absent; corrupt JSON is
  removed likewise. A `getItem` failure restores as absent.
- **What dehydrates.** Only successful queries (TanStack's default predicate;
  `dehydrate(queryClient)` is called with no override).
- **Writes.** Saves are throttled (1000ms coalescing) on query-cache events, wired once
  at the app root (`QueryCacheBoot` in `app/_layout.tsx` restores once, then keeps the
  save subscription for the session). Write failures are **swallowed by design** — the
  in-memory cache stays authoritative, the opposite policy from the queue's (§2.2),
  because a lost cache write costs a re-fetch while a lost queue write costs an answer.

## 10. Diagnostics

Queue events are recorded via `recordSessionDiagnostic` (outcome `"queue"`, reason
allow-listed, no payloads — counts and sources only) into the bounded (100-entry)
session diagnostic ring:

| Reason | When | Extra fields |
| --- | --- | --- |
| `queue_corrupt_quarantined` | Unreadable blob (unparseable, wrong shape, or future format version) quarantined to the dead-letter slot. Deduped per raw blob per process. | `source: "queue"` |
| `queue_invalid_items_dropped` | Readable blob contained structurally invalid items; valid entries kept. Deduped per raw blob per process. | `source: "queue"`, `count` = invalid count |
| `queue_write_failed` | A queue `setItem` was rejected (live write or failed-quarantine write); the caller sees `QueueStorageError`. | `source: "queue"` |
| `queue_exhausted` | An item reached `MAX_ATTEMPTS` and was quarantined, after both writes landed — once per exhaustion. | `source: "queue"`, `count` = final attempts |

## Tests

- `apps/mobile/src/lib/resilience/__tests__/queue.test.ts` — enqueue/peek/flush,
  newest-wins, drop predicate table, per-item report ids, definitive-abort and
  resurrection pins, mid-flush concurrency, corruption quarantine, durability honesty,
  retry horizon and precedence, envelope v0/v1/future-version handling, wipe coverage.
- `apps/mobile/src/auth/session-boundary.test.ts` — the §7 wipe across logout/expiry
  and account switch, including corrupt-blob cleanup.
- `apps/mobile/src/test/exam-session-recovery.test.tsx` — the §3.1 trigger set
  (reconnect, once-per-attempt, session-recovery transition) at the `ExamNetGate`.
- `apps/mobile/src/test/exam-runner.test.tsx` — screen chip reconciliation
  (dropped/exhausted ≠ saved, non-durable enqueue → FAILED).
- `apps/mobile/src/lib/resilience/__tests__/persistence.test.ts` — the §9 buster /
  maxAge / throttling contract.
