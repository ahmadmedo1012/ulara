/**
 * R334 B8 — the offline exam-answer queue unit tests: enqueue/peek/flush,
 * stable-id conflict (newest wins), failure retry, permanent-drop, and
 * single-flight flush. AsyncStorage rides the global jest mock.
 */
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ApiError } from "@/api/client";
import {
  ANSWER_QUEUE_DEADLETTER_STORAGE_KEY,
  ANSWER_QUEUE_FAILED_STORAGE_KEY,
  ANSWER_QUEUE_FORMAT_VERSION,
  ANSWER_QUEUE_STORAGE_KEY,
  MAX_ATTEMPTS,
  QueueStorageError,
  clearAnswerQueue,
  enqueueAnswer,
  flushAnswers,
  isPermanentAnswerError,
  peekAnswers,
  pendingAnswerCount,
  removeAnswer,
  sendAnswerViaExamsApi,
  type QueuedAnswer,
} from "../queue";
import { getSessionDiagnostics, resetSessionDiagnostics } from "@/lib/sessionDiagnostics";

beforeEach(async () => {
  await clearAnswerQueue();
});

afterEach(async () => {
  await clearAnswerQueue();
});

const mcq = (questionId: string, choiceIndex: number, attemptId = "a1") => ({
  attemptId,
  questionId,
  choiceIndex,
});

describe("enqueue / peek", () => {
  it("stores answers FIFO by enqueuedAt and derives stable ids", async () => {
    await enqueueAnswer({ ...mcq("q1", 2), now: 100 });
    await enqueueAnswer({ ...mcq("q2", 0), now: 50 });
    const items = await peekAnswers();
    expect(items.map((q) => q.questionId)).toEqual(["q2", "q1"]);
    expect(items[0].id).toBe("a1:q2");
    expect(items[0].attempts).toBe(0);
    expect(await pendingAnswerCount()).toBe(2);
  });

  it("CONFLICT: re-answering a pending question replaces it (newest wins)", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 100 });
    await enqueueAnswer({ ...mcq("q1", 3), now: 200 });
    const items = await peekAnswers();
    expect(items).toHaveLength(1);
    expect(items[0].choiceIndex).toBe(3);
    expect(items[0].enqueuedAt).toBe(200);
  });

  it("validates the payload honestly", async () => {
    await expect(enqueueAnswer({ attemptId: "", questionId: "q1", choiceIndex: 1 })).rejects.toThrow();
    await expect(enqueueAnswer({ attemptId: "a1", questionId: "q1" })).rejects.toThrow(
      /answerText or choiceIndex/,
    );
  });

  it("removeAnswer drops exactly one item", async () => {
    await enqueueAnswer(mcq("q1", 1));
    await enqueueAnswer(mcq("q2", 1));
    await removeAnswer("a1:q1");
    expect((await peekAnswers()).map((q) => q.questionId)).toEqual(["q2"]);
  });
});

describe("flushAnswers", () => {
  it("sends FIFO and empties the queue on success", async () => {
    await enqueueAnswer({ ...mcq("q1", 2), now: 10 });
    await enqueueAnswer({ ...mcq("q2", 1), now: 20 });
    const sent: string[] = [];
    const report = await flushAnswers(async (item) => {
      sent.push(item.id);
    });
    expect(sent).toEqual(["a1:q1", "a1:q2"]);
    expect(report).toMatchObject({ sent: 2, failed: 0, dropped: 0, remaining: 0 });
    expect(await peekAnswers()).toEqual([]);
  });

  it("FAILURE RETRY: failed sends stay queued with attempts + lastError, then succeed", async () => {
    await enqueueAnswer({ ...mcq("q1", 2), now: 10 });
    await enqueueAnswer({ attemptId: "a1", questionId: "q9", answerText: "تحليل", now: 20 });

    let fail = true;
    const report1 = await flushAnswers(async () => {
      if (fail) throw new Error("NETWORK: تعذّر الاتصال");
    });
    expect(report1).toMatchObject({ sent: 0, failed: 2, remaining: 2 });

    const afterFail = await peekAnswers();
    expect(afterFail.every((q) => q.attempts === 1)).toBe(true);
    expect(afterFail.every((q) => q.lastError === "NETWORK: تعذّر الاتصال")).toBe(true);
    expect(afterFail.every((q) => typeof q.lastTriedAt === "number")).toBe(true);

    fail = false;
    const report2 = await flushAnswers(async () => undefined);
    expect(report2).toMatchObject({ sent: 2, failed: 0, remaining: 0 });
    expect(await peekAnswers()).toEqual([]);
  });

  it("shouldDrop marks permanent failures as dropped (reported, not silent)", async () => {
    await enqueueAnswer(mcq("q1", 1));
    const gone = new Error("attempt closed");
    const report = await flushAnswers(
      async () => {
        throw gone;
      },
      { shouldDrop: (err) => err === gone },
    );
    expect(report).toMatchObject({ sent: 0, failed: 0, dropped: 1, remaining: 0 });
    expect(await peekAnswers()).toEqual([]);
  });

  it("single-flight: concurrent flushes share one run", async () => {
    await enqueueAnswer(mcq("q1", 1));
    await enqueueAnswer(mcq("q2", 1));
    let calls = 0;
    const sender = async () => {
      calls += 1;
      await Promise.resolve();
    };
    const [r1, r2] = await Promise.all([flushAnswers(sender), flushAnswers(sender)]);
    expect(calls).toBe(2); // each item sent exactly once, not four times
    expect(r1).toEqual(r2);
    expect(await pendingAnswerCount()).toBe(0);
  });

  it("carries the full answer shape to the sender (aligned with examsApi.answer)", async () => {
    await enqueueAnswer({ attemptId: "a7", questionId: "q3", answerText: "جواب مقالي" });
    let seen: QueuedAnswer | null = null;
    await flushAnswers(async (item) => {
      seen = item;
    });
    expect(seen).toMatchObject({
      attemptId: "a7",
      questionId: "q3",
      answerText: "جواب مقالي",
    });
  });
});

describe("the shipped sender", () => {
  it("is wired to examsApi.answer with the checkpoint payload shape", async () => {
    // The adapter posts through the (globally mocked) fetch — assert the
    // wire shape: URL, method, and the examsApi.answer payload.
    const item: QueuedAnswer = {
      id: "a1:q1",
      attemptId: "a1",
      questionId: "q1",
      choiceIndex: 3,
      enqueuedAt: 1,
      attempts: 0,
    };
    await sendAnswerViaExamsApi(item);
    const fetchMock = globalThis.fetch as unknown as {
      mock: { calls: [string, { method?: string; body?: string }][] };
    };
    const [url, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
    expect(String(url)).toContain("/exams/attempts/a1/answer");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body ?? "{}")).toEqual({ questionId: "q1", choiceIndex: 3 });
  });
});

describe("shipped drop predicate (isPermanentAnswerError) — gap 1", () => {
  it("403 FORBIDDEN drops permanently: 2 seeded items dropped, second flush sends nothing", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    await enqueueAnswer({ ...mcq("q2", 2), now: 20 });
    let calls = 0;
    const forbiddenSender = async () => {
      calls += 1;
      // Backend answers 403 FORBIDDEN for a closed/graded/expired
      // attempt (and for a wrong-role/demoted user via requireRole):
      // re-sending can never succeed, so the item must drop.
      throw new ApiError("FORBIDDEN", "انتهت هذه المحاولة", 403);
    };
    const report = await flushAnswers(forbiddenSender, { shouldDrop: isPermanentAnswerError });
    expect(report).toMatchObject({ sent: 0, failed: 0, dropped: 2, remaining: 0 });
    expect(await peekAnswers()).toEqual([]);

    const report2 = await flushAnswers(forbiddenSender, { shouldDrop: isPermanentAnswerError });
    expect(calls).toBe(2); // second flush performs zero sends
    expect(report2).toMatchObject({ sent: 0, failed: 0, dropped: 0, remaining: 0 });
  });

  it("404 NOT_FOUND still drops (attempt gone server-side)", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    await enqueueAnswer({ ...mcq("q2", 2), now: 20 });
    const report = await flushAnswers(
      async () => {
        throw new ApiError("NOT_FOUND", "المحاولة غير موجودة", 404);
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(report).toMatchObject({ sent: 0, failed: 0, dropped: 2, remaining: 0 });
    expect(await peekAnswers()).toEqual([]);
  });

  it("SESSION_UNVERIFIED (transient 401) never drops — items re-queue with attempts recorded", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    await enqueueAnswer({ ...mcq("q2", 2), now: 20 });
    const report = await flushAnswers(
      async () => {
        // Exactly what the client throws for a transient refresh
        // failure (src/api/client.ts): session kept, retry later.
        throw new ApiError("SESSION_UNVERIFIED", "تعذّر تجديد الجلسة مؤقتاً", 0);
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(report).toMatchObject({ sent: 0, failed: 2, dropped: 0, remaining: 2 });
    const items = await peekAnswers();
    expect(items).toHaveLength(2);
    expect(items.every((q) => q.attempts === 1)).toBe(true);
  });

  it("400 does NOT drop — pinned policy: re-queues so re-answering (newest-wins) can fix a bad choiceIndex", async () => {
    await enqueueAnswer({ ...mcq("q1", 99), now: 10 });
    const badRequest = await flushAnswers(
      async () => {
        // choiceIndex outside the question's choices → backend 400.
        throw new ApiError("BAD_REQUEST", "رقم الخيار المرسل غير صالح لهذا السؤال", 400);
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(badRequest).toMatchObject({ sent: 0, failed: 1, dropped: 0, remaining: 1 });

    // The fix path the policy exists for: re-answering replaces the
    // queued item (newest-wins), and the next flush sends the
    // corrected choice instead of having dropped the answer.
    await enqueueAnswer({ ...mcq("q1", 1), now: 20 });
    const sentItems: QueuedAnswer[] = [];
    const fixed = await flushAnswers(
      async (item) => {
        sentItems.push(item);
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(fixed).toMatchObject({ sent: 1, failed: 0, dropped: 0, remaining: 0 });
    expect(sentItems).toHaveLength(1);
    expect(sentItems[0]).toMatchObject({ questionId: "q1", choiceIndex: 1 });
  });

  it("predicate table: only 403/404 ApiErrors drop; 401 / offline / 5xx / 429 / abort / 400 never do", () => {
    expect(isPermanentAnswerError(new ApiError("FORBIDDEN", "انتهت هذه المحاولة", 403))).toBe(true);
    expect(isPermanentAnswerError(new ApiError("NOT_FOUND", "المحاولة غير موجودة", 404))).toBe(true);
    const neverDrop: unknown[] = [
      new ApiError("SESSION_UNVERIFIED", "تعذّر تجديد الجلسة مؤقتاً", 0),
      new ApiError("UNAUTHENTICATED", "انتهت صلاحية الجلسة", 401),
      new ApiError("TOKEN_EXPIRED", "انتهت الجلسة", 401),
      new ApiError("NETWORK", "تعذّر الاتصال", 0),
      new ApiError("TIMEOUT", "انتهت مهلة الطلب", 0),
      new ApiError("TOO_MANY_REQUESTS", "طلبات كثيرة", 429),
      new ApiError("INTERNAL", "حدث خطأ غير متوقع", 500),
      new ApiError("BAD_REQUEST", "طلب غير صالح", 400),
      new ApiError("VALIDATION_ERROR", "بيانات غير صالحة", 400),
      new Error("offline"),
      "FORBIDDEN",
      null,
      undefined,
    ];
    for (const err of neverDrop) {
      expect(isPermanentAnswerError(err)).toBe(false);
    }
  });
});

describe("FlushReport per-item ids (dropped ≠ saved)", () => {
  it("mixed flush: sent/dropped ids listed FIFO, transient survivor in neither list and still queued", async () => {
    const a1 = "att-1";
    await enqueueAnswer({ ...mcq("q-sent", 1, a1), now: 10 });
    await enqueueAnswer({ ...mcq("q-forbidden", 2, a1), now: 20 });
    await enqueueAnswer({ ...mcq("q-offline", 3, a1), now: 30 });
    await enqueueAnswer({ ...mcq("q-gone", 0, a1), now: 40 });
    const report = await flushAnswers(
      async (item) => {
        if (item.questionId === "q-forbidden") throw new ApiError("FORBIDDEN", "انتهت هذه المحاولة", 403);
        if (item.questionId === "q-gone") throw new ApiError("NOT_FOUND", "المحاولة غير موجودة", 404);
        if (item.questionId === "q-offline") throw new Error("NETWORK: تعذّر الاتصال");
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(report).toMatchObject({ sent: 1, failed: 1, dropped: 2, remaining: 1 });
    expect(report.sentQueueIds).toEqual(["att-1:q-sent"]);
    expect(report.droppedQueueIds).toEqual(["att-1:q-forbidden", "att-1:q-gone"]);
    expect(report.sentQueueIds).toHaveLength(report.sent);
    expect(report.droppedQueueIds).toHaveLength(report.dropped);
    // The transient failure is in NEITHER per-item list and stays queued
    // with its attempt recorded — the screen leaves its chip queued.
    const survivors = await peekAnswers();
    expect(survivors.map((q) => q.id)).toEqual(["att-1:q-offline"]);
    expect(survivors[0].attempts).toBe(1);
  });

  it("empty flush reports empty per-item lists alongside the zero counts", async () => {
    const report = await flushAnswers(async () => undefined, { shouldDrop: isPermanentAnswerError });
    expect(report).toMatchObject({ sent: 0, failed: 0, dropped: 0, remaining: 0 });
    expect(report.sentQueueIds).toEqual([]);
    expect(report.droppedQueueIds).toEqual([]);
  });
});

describe("definitive auth death — flush abort + resurrection guard (gap 8)", () => {
  // Exactly what the shipped client throws after a refused refresh
  // (src/api/client.ts: onSessionExpired fires, THEN this throws).
  const definitive401 = () =>
    new ApiError("UNAUTHENTICATED", "انتهت صلاحية الجلسة — سجّل الدخول من جديد", 401);

  it("item1 definitive-401 aborts: items 2-3 NOT sent, bridge fired exactly once, unattempted items survive intact", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    await enqueueAnswer({ ...mcq("q2", 2), now: 20 });
    await enqueueAnswer({ ...mcq("q3", 3), now: 30 });
    // Sender mimics the shipped client sequence: the onSessionExpired
    // bridge fires FIRST, then UNAUTHENTICATED/401 throws.
    let bridgeCalls = 0;
    const attempted: string[] = [];
    const report = await flushAnswers(
      async (item) => {
        attempted.push(item.id);
        bridgeCalls += 1;
        throw definitive401();
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(attempted).toEqual(["a1:q1"]); // items 2-3 never attempted
    expect(bridgeCalls).toBe(1);
    expect(report).toMatchObject({ sent: 0, failed: 1, dropped: 0, remaining: 3 });
    expect(report.sentQueueIds).toEqual([]);
    expect(report.droppedQueueIds).toEqual([]);
    const items = await peekAnswers();
    expect(items.map((q) => q.id)).toEqual(["a1:q1", "a1:q2", "a1:q3"]);
    expect(items[0].attempts).toBe(1); // attempted item recorded its failure
    expect(items[1].attempts).toBe(0); // carried over unattempted
    expect(items[2].attempts).toBe(0);
  });

  it("resurrection pin: the session-boundary queue wipe lands mid-flush → storage stays empty after the aborted flush settles", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    await enqueueAnswer({ ...mcq("q2", 2), now: 20 });
    await enqueueAnswer({ ...mcq("q3", 3), now: 30 });
    let calls = 0;
    const report = await flushAnswers(
      async () => {
        calls += 1;
        // clearSession's queue wipe (bridge, fired before the throw)
        // has landed in storage by the time the flush sees the error.
        await clearAnswerQueue();
        throw definitive401();
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(calls).toBe(1);
    expect(report).toMatchObject({ sent: 0, failed: 1, dropped: 0, remaining: 0 });
    // The stale survivor snapshot must NOT be written back over the wipe.
    expect(await peekAnswers()).toEqual([]);
    expect(await pendingAnswerCount()).toBe(0);
  });

  it("SESSION_UNVERIFIED (transient, session kept) does NOT abort — later items still send in the same flush", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    await enqueueAnswer({ ...mcq("q2", 2), now: 20 });
    await enqueueAnswer({ ...mcq("q3", 3), now: 30 });
    const attempted: string[] = [];
    const report = await flushAnswers(
      async (item) => {
        attempted.push(item.id);
        if (item.questionId === "q1") {
          throw new ApiError("SESSION_UNVERIFIED", "تعذّر تجديد الجلسة مؤقتاً", 0);
        }
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(attempted).toEqual(["a1:q1", "a1:q2", "a1:q3"]);
    expect(report).toMatchObject({ sent: 2, failed: 1, dropped: 0, remaining: 1 });
    const items = await peekAnswers();
    expect(items.map((q) => q.id)).toEqual(["a1:q1"]);
    expect(items[0].attempts).toBe(1);
  });

  it("definitive-401 on a later item: earlier sends stay sent, tail carried over unattempted", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    await enqueueAnswer({ ...mcq("q2", 2), now: 20 });
    await enqueueAnswer({ ...mcq("q3", 3), now: 30 });
    const attempted: string[] = [];
    const report = await flushAnswers(
      async (item) => {
        attempted.push(item.id);
        if (item.questionId === "q2") throw definitive401();
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(attempted).toEqual(["a1:q1", "a1:q2"]);
    expect(report).toMatchObject({ sent: 1, failed: 1, dropped: 0, remaining: 2 });
    expect(report.sentQueueIds).toEqual(["a1:q1"]);
    const items = await peekAnswers();
    expect(items.map((q) => q.id)).toEqual(["a1:q2", "a1:q3"]);
    expect(items[0].attempts).toBe(1);
    expect(items[1].attempts).toBe(0);
  });
});

describe("concurrency — enqueue/flush serialization (slice 5, gap 3)", () => {
  const definitive401 = () =>
    new ApiError("UNAUTHENTICATED", "انتهت صلاحية الجلسة — سجّل الدخول من جديد", 401);

  it("answer enqueued DURING a flush (slow sender) survives the writeback; sent items are gone", async () => {
    await enqueueAnswer({ ...mcq("q1", 2), now: 10 });
    await enqueueAnswer({ ...mcq("q2", 1), now: 20 });
    const attempted: string[] = [];
    const report = await flushAnswers(async (item) => {
      attempted.push(item.id);
      if (item.questionId === "q1") {
        // The student taps q3 while q1's POST is in flight — the flush
        // window is N × up-to-20s sends, the tap lands in storage long
        // before the flush's final writeback.
        await enqueueAnswer({ ...mcq("q3", 3), now: 30 });
      }
    });
    expect(attempted).toEqual(["a1:q1", "a1:q2"]); // q3 not in the snapshot: not attempted this flush
    expect(report).toMatchObject({ sent: 2, failed: 0, dropped: 0, remaining: 1 });
    const items = await peekAnswers();
    expect(items.map((q) => q.id)).toEqual(["a1:q3"]); // B survived, sent items gone
    expect(items[0]).toMatchObject({ choiceIndex: 3, attempts: 0 });
  });

  it("Promise.all concurrent enqueues on different questions lose neither", async () => {
    await Promise.all([
      enqueueAnswer({ ...mcq("q1", 1), now: 10 }),
      enqueueAnswer({ ...mcq("q2", 2), now: 20 }),
      enqueueAnswer({ ...mcq("q3", 3), now: 30 }),
    ]);
    expect((await peekAnswers()).map((q) => q.id)).toEqual(["a1:q1", "a1:q2", "a1:q3"]);
  });

  it("concurrent enqueues on the SAME question still collapse newest-wins (lock is FIFO)", async () => {
    await Promise.all([
      enqueueAnswer({ ...mcq("q1", 1), now: 100 }),
      enqueueAnswer({ ...mcq("q1", 3), now: 200 }),
    ]);
    const items = await peekAnswers();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ choiceIndex: 3, enqueuedAt: 200 });
  });

  it("re-answering a question mid-flush: the stored newest copy survives even though the snapshot copy was sent", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    await enqueueAnswer({ ...mcq("q2", 2), now: 20 });
    const report = await flushAnswers(async (item) => {
      if (item.questionId === "q1") {
        // Re-tap q1 while its snapshot copy is in flight: storage holds
        // the newest copy; the flush must not clobber it with "sent".
        await enqueueAnswer({ ...mcq("q1", 3), now: 99 });
      }
    });
    expect(report).toMatchObject({ sent: 2, failed: 0, dropped: 0, remaining: 1 });
    const items = await peekAnswers();
    expect(items.map((q) => q.id)).toEqual(["a1:q1"]);
    expect(items[0]).toMatchObject({ choiceIndex: 3, enqueuedAt: 99, attempts: 0 });
  });

  it("enqueue during an ABORT-path flush (no wipe): carried-over survivors + mid-flush B survive, nothing resurrected", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    await enqueueAnswer({ ...mcq("q2", 2), now: 20 });
    await enqueueAnswer({ ...mcq("q3", 3), now: 30 });
    const attempted: string[] = [];
    const report = await flushAnswers(
      async (item) => {
        attempted.push(item.id);
        // Tap q4 mid-flush, then the definitive 401 lands (injected
        // sender: no session clear behind it).
        await enqueueAnswer({ ...mcq("q4", 0), now: 40 });
        throw definitive401();
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(attempted).toEqual(["a1:q1"]);
    expect(report).toMatchObject({ sent: 0, failed: 1, dropped: 0, remaining: 4 });
    const items = await peekAnswers();
    expect(items.map((q) => q.id)).toEqual(["a1:q1", "a1:q2", "a1:q3", "a1:q4"]);
    expect(items.map((q) => q.attempts)).toEqual([1, 0, 0, 0]);
  });

  it("enqueue then session wipe during an ABORT-path flush: storage stays empty (B dies with the session, no resurrection)", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    await enqueueAnswer({ ...mcq("q2", 2), now: 20 });
    const report = await flushAnswers(
      async () => {
        await enqueueAnswer({ ...mcq("q3", 3), now: 30 });
        await clearAnswerQueue(); // the session-boundary wipe lands after B
        throw definitive401();
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(report).toMatchObject({ sent: 0, failed: 1, dropped: 0, remaining: 0 });
    expect(await peekAnswers()).toEqual([]);
  });
});

describe("storage honesty", () => {
  it("persists under the documented key as a v1 envelope", async () => {
    await enqueueAnswer(mcq("q1", 1));
    const raw = await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY);
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw as string) as { v: number; items: QueuedAnswer[] };
    expect(parsed.v).toBe(ANSWER_QUEUE_FORMAT_VERSION);
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0].id).toBe("a1:q1");
  });
});

describe("storage envelope version (slice 18, gap 9)", () => {
  const queueDiagnostics = () => getSessionDiagnostics().filter((e) => e.outcome === "queue");
  const validItem = (questionId: string, enqueuedAt: number): QueuedAnswer => ({
    id: `a1:${questionId}`,
    attemptId: "a1",
    questionId,
    choiceIndex: 2,
    enqueuedAt,
    attempts: 0,
  });

  beforeEach(() => {
    resetSessionDiagnostics();
  });

  it("legacy bare-array blob (v0) loads with per-item validation; the next write migrates it to the v1 envelope in place", async () => {
    await AsyncStorage.setItem(ANSWER_QUEUE_STORAGE_KEY, JSON.stringify([validItem("q2", 20), validItem("q1", 10)]));
    expect((await peekAnswers()).map((q) => q.id)).toEqual(["a1:q1", "a1:q2"]);
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBeNull();
    expect(queueDiagnostics()).toEqual([]);
    await enqueueAnswer({ ...mcq("q3", 1), now: 30 });
    const parsed = JSON.parse((await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY)) as string) as {
      v: number;
      items: QueuedAnswer[];
    };
    expect(parsed.v).toBe(1);
    expect(parsed.items.map((q) => q.id)).toEqual(["a1:q1", "a1:q2", "a1:q3"]);
  });

  it("v1 roundtrip: envelope survives enqueue→peek→flush; an emptied queue persists as v1 with no items", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    expect((await peekAnswers()).map((q) => q.id)).toEqual(["a1:q1"]);
    const report = await flushAnswers(async () => undefined);
    expect(report).toMatchObject({ sent: 1, remaining: 0 });
    expect(JSON.parse((await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY)) as string)).toEqual({ v: 1, items: [] });
    expect(await peekAnswers()).toEqual([]);
  });

  it("v1 envelope with an invalid item keeps the valid entries + ONE counted diagnostic, no dead-letter", async () => {
    const valid = validItem("q1", 10);
    await AsyncStorage.setItem(ANSWER_QUEUE_STORAGE_KEY, JSON.stringify({ v: 1, items: [valid, { id: 123 }] }));
    expect(await peekAnswers()).toEqual([valid]);
    expect(queueDiagnostics()).toMatchObject([
      { reason: "queue_invalid_items_dropped", source: "queue", count: 1 },
    ]);
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBeNull();
  });

  it("future v2 blob: quarantined whole to dead-letter + diagnostic + [], never crashes, main key untouched by reads, flush sends nothing", async () => {
    const blob = JSON.stringify({ v: 2, items: [validItem("q1", 10)] });
    await AsyncStorage.setItem(ANSWER_QUEUE_STORAGE_KEY, blob);
    await expect(peekAnswers()).resolves.toEqual([]);
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBe(blob);
    expect(queueDiagnostics()).toMatchObject([{ reason: "queue_corrupt_quarantined", source: "queue" }]);
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY)).toBe(blob);
    // Repeated peeks of the same future blob stay deduped (no ring spam).
    await peekAnswers();
    expect(queueDiagnostics()).toHaveLength(1);
    let sends = 0;
    const report = await flushAnswers(async () => {
      sends += 1;
    });
    expect(sends).toBe(0);
    expect(report).toMatchObject({ sent: 0, failed: 0, dropped: 0, exhausted: 0, remaining: 0 });
    expect(await peekAnswers()).toEqual([]);
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBe(blob);
  });

  it("malformed v1 envelope (items not an array) takes the same quarantine path as any wrong shape", async () => {
    const blob = JSON.stringify({ v: 1, items: "nope" });
    await AsyncStorage.setItem(ANSWER_QUEUE_STORAGE_KEY, blob);
    await expect(peekAnswers()).resolves.toEqual([]);
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBe(blob);
    expect(queueDiagnostics()).toMatchObject([{ reason: "queue_corrupt_quarantined", source: "queue" }]);
  });

  it("wipe (clearAnswerQueue) clears the envelope key and both quarantine slots", async () => {
    await enqueueAnswer(mcq("q1", 1));
    await AsyncStorage.setItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY, "{oops");
    await AsyncStorage.setItem(ANSWER_QUEUE_FAILED_STORAGE_KEY, JSON.stringify(validItem("q9", 1)));
    await clearAnswerQueue();
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY)).toBeNull();
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBeNull();
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_FAILED_STORAGE_KEY)).toBeNull();
  });
});

describe("corruption quarantine + durability honesty (slice 6, gaps 4+5)", () => {
  const queueDiagnostics = () => getSessionDiagnostics().filter((e) => e.outcome === "queue");

  beforeEach(() => {
    resetSessionDiagnostics();
  });

  it("(a) storage seeded '{oops': readAll [] + dead-letter holds the raw blob + diagnostic recorded; reads never wipe the main key", async () => {
    await AsyncStorage.setItem(ANSWER_QUEUE_STORAGE_KEY, "{oops");
    await expect(peekAnswers()).resolves.toEqual([]);
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBe("{oops");
    expect(queueDiagnostics()).toHaveLength(1);
    expect(queueDiagnostics()[0]).toMatchObject({
      outcome: "queue",
      reason: "queue_corrupt_quarantined",
      source: "queue",
    });
    // Repeated reads of the same corrupt bytes: deduped (no ring spam),
    // main key left untouched until a legitimate write.
    await peekAnswers();
    await pendingAnswerCount();
    expect(queueDiagnostics()).toHaveLength(1);
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY)).toBe("{oops");
    // The next legitimate write overwrites the main key only AFTER the
    // quarantine copy exists — the dead-letter copy survives it.
    await enqueueAnswer(mcq("q1", 1));
    expect((await peekAnswers()).map((q) => q.id)).toEqual(["a1:q1"]);
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBe("{oops");
  });

  it("non-array JSON blob gets the same quarantine contract (valid JSON, wrong shape)", async () => {
    await AsyncStorage.setItem(ANSWER_QUEUE_STORAGE_KEY, "{\"x\":1}");
    await expect(peekAnswers()).resolves.toEqual([]);
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBe("{\"x\":1}");
    expect(queueDiagnostics()).toMatchObject([{ reason: "queue_corrupt_quarantined" }]);
  });

  it("(b) [{valid},{bad}]: valid survives byte-identical, ONE diagnostic names the invalid count, no dead-letter", async () => {
    const valid: QueuedAnswer = {
      id: "a1:q1",
      attemptId: "a1",
      questionId: "q1",
      choiceIndex: 2,
      enqueuedAt: 10,
      attempts: 0,
    };
    await AsyncStorage.setItem(ANSWER_QUEUE_STORAGE_KEY, JSON.stringify([valid, { id: 123 }]));
    expect(await peekAnswers()).toEqual([valid]);
    const diags = queueDiagnostics();
    expect(diags).toHaveLength(1);
    expect(diags[0]).toMatchObject({
      outcome: "queue",
      reason: "queue_invalid_items_dropped",
      source: "queue",
      count: 1,
    });
    // Parseable array ≠ corruption: nothing is quarantined.
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBeNull();
    // Repeated peek of the same blob does not re-diagnose.
    await peekAnswers();
    expect(queueDiagnostics()).toHaveLength(1);
  });

  it("clearAnswerQueue also wipes the dead-letter slot (it holds payloads)", async () => {
    await AsyncStorage.setItem(ANSWER_QUEUE_STORAGE_KEY, "{oops");
    await peekAnswers();
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBe("{oops");
    await clearAnswerQueue();
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY)).toBeNull();
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBeNull();
  });

  it("(c) setItem rejects on enqueue: caller sees QueueStorageError (typed, cause kept), nothing durable, next enqueue recovers", async () => {
    const setItem = AsyncStorage.setItem as jest.MockedFunction<typeof AsyncStorage.setItem>;
    setItem.mockRejectedValueOnce(new Error("quota exceeded"));
    let caught: unknown;
    try {
      await enqueueAnswer(mcq("q1", 1));
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(QueueStorageError);
    expect((caught as QueueStorageError).code).toBe("QUEUE_STORAGE_WRITE_FAILED");
    expect((caught as QueueStorageError).cause).toBeInstanceOf(Error);
    expect(queueDiagnostics()).toMatchObject([{ reason: "queue_write_failed", source: "queue" }]);
    // Nothing was persisted — the tap exists nowhere, which is exactly
    // why the screen maps this rejection to FAILED, never «queued».
    expect(await peekAnswers()).toEqual([]);
    // The failure does not poison later writes.
    await enqueueAnswer(mcq("q1", 1));
    expect(await pendingAnswerCount()).toBe(1);
  });

  it("flush writeback setItem failure surfaces as QueueStorageError; stored items survive to re-send next flush", async () => {
    await enqueueAnswer(mcq("q1", 1));
    const setItem = AsyncStorage.setItem as jest.MockedFunction<typeof AsyncStorage.setItem>;
    setItem.mockRejectedValueOnce(new Error("quota exceeded"));
    let sends = 0;
    await expect(
      flushAnswers(async () => {
        sends += 1;
      }),
    ).rejects.toBeInstanceOf(QueueStorageError);
    expect(sends).toBe(1); // the send happened; only the removal writeback failed
    // Storage truth: the item is still stored (attempts unbumped) — the
    // next flush re-sends it harmlessly instead of losing it silently.
    const stored = await peekAnswers();
    expect(stored).toHaveLength(1);
    expect(stored[0].attempts).toBe(0);
    const report = await flushAnswers(async () => {
      sends += 1;
    });
    expect(report).toMatchObject({ sent: 1, remaining: 0 });
    expect(sends).toBe(2);
    expect(await peekAnswers()).toEqual([]);
  });
});

describe("retry horizon — MAX_ATTEMPTS terminal quarantine (slice 7, gap 6)", () => {
  const queueDiagnostics = () => getSessionDiagnostics().filter((e) => e.outcome === "queue");
  // An endpoint that 500s forever for one question: transient, never
  // permanent, never definitive — the only exit is the horizon.
  const always500 = async () => {
    throw new ApiError("INTERNAL", "حدث خطأ غير متوقع", 500);
  };
  const flush500 = (shouldDrop = isPermanentAnswerError) =>
    flushAnswers(always500, { shouldDrop });
  const quarantined = async (): Promise<QueuedAnswer | null> => {
    const raw = await AsyncStorage.getItem(ANSWER_QUEUE_FAILED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as QueuedAnswer) : null;
  };

  beforeEach(() => {
    resetSessionDiagnostics();
  });

  it(`MAX_ATTEMPTS-1 transient failures → still live (attempts recorded, no quarantine, no diagnostic)`, async () => {
    await enqueueAnswer({ ...mcq("q1", 2), now: 10 });
    for (let i = 0; i < MAX_ATTEMPTS - 1; i += 1) {
      const report = await flush500();
      expect(report).toMatchObject({ sent: 0, failed: 1, dropped: 0, exhausted: 0, remaining: 1 });
      expect(report.exhaustedQueueIds).toEqual([]);
    }
    const items = await peekAnswers();
    expect(items).toHaveLength(1);
    expect(items[0].attempts).toBe(MAX_ATTEMPTS - 1);
    expect(items[0].lastError).toBeTruthy();
    expect(await quarantined()).toBeNull();
    expect(queueDiagnostics().filter((e) => e.reason === "queue_exhausted")).toEqual([]);
  });

  it("the MAX_ATTEMPTS-th transient failure is terminal: live queue empty, quarantine holds the final item, queue_exhausted diagnostic, distinct report count", async () => {
    await enqueueAnswer({ ...mcq("q1", 2), now: 10 });
    let calls = 0;
    const counting500 = async () => {
      calls += 1;
      throw new ApiError("INTERNAL", "حدث خطأ غير متوقع", 500);
    };
    let report;
    for (let i = 0; i < MAX_ATTEMPTS; i += 1) {
      report = await flushAnswers(counting500, { shouldDrop: isPermanentAnswerError });
    }
    expect(calls).toBe(MAX_ATTEMPTS);
    // Distinctly counted: NOT failed (re-queued), NOT dropped
    // (permanent), NOT remaining (no longer live).
    expect(report).toMatchObject({ sent: 0, failed: 0, dropped: 0, exhausted: 1, remaining: 0 });
    expect(report?.exhaustedQueueIds).toEqual(["a1:q1"]);
    expect(report?.sentQueueIds).toEqual([]);
    expect(report?.droppedQueueIds).toEqual([]);
    expect(await peekAnswers()).toEqual([]);
    const held = await quarantined();
    expect(held).toMatchObject({
      id: "a1:q1",
      attemptId: "a1",
      questionId: "q1",
      choiceIndex: 2,
      attempts: MAX_ATTEMPTS,
    });
    expect(held?.lastError).toBeTruthy();
    expect(typeof held?.lastTriedAt).toBe("number");
    const diags = queueDiagnostics().filter((e) => e.reason === "queue_exhausted");
    expect(diags).toHaveLength(1);
    expect(diags[0]).toMatchObject({ outcome: "queue", source: "queue", count: MAX_ATTEMPTS });
    // Terminal: further flushes send nothing for that item.
    const after = await flushAnswers(counting500, { shouldDrop: isPermanentAnswerError });
    expect(calls).toBe(MAX_ATTEMPTS);
    expect(after).toMatchObject({ sent: 0, failed: 0, dropped: 0, exhausted: 0, remaining: 0 });
  });

  it("re-answering a LIVE item re-arms it deliberately: newest copy replaces with attempts reset to 0", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    for (let i = 0; i < 3; i += 1) await flush500();
    expect((await peekAnswers())[0].attempts).toBe(3);
    await enqueueAnswer({ ...mcq("q1", 3), now: 99 });
    const items = await peekAnswers();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ choiceIndex: 3, enqueuedAt: 99, attempts: 0 });
    expect(items[0].lastError).toBeUndefined();
    expect(items[0].lastTriedAt).toBeUndefined();
  });

  it("re-answering a qid in failed-quarantine creates a FRESH live item (attempts 0) that sends; the quarantined copy stays as the forensic record", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    for (let i = 0; i < MAX_ATTEMPTS; i += 1) await flush500();
    expect(await peekAnswers()).toEqual([]);
    expect(await quarantined()).toMatchObject({ choiceIndex: 1, attempts: MAX_ATTEMPTS });

    await enqueueAnswer({ ...mcq("q1", 0), now: 500 });
    const live = await peekAnswers();
    expect(live).toHaveLength(1);
    expect(live[0]).toMatchObject({ choiceIndex: 0, attempts: 0 });
    // Enqueue does not clear or rewrite the quarantine slot.
    expect(await quarantined()).toMatchObject({ choiceIndex: 1, attempts: MAX_ATTEMPTS });

    const sentItems: QueuedAnswer[] = [];
    const report = await flushAnswers(async (item) => {
      sentItems.push(item);
    });
    expect(report).toMatchObject({ sent: 1, exhausted: 0, remaining: 0 });
    expect(sentItems).toHaveLength(1);
    expect(sentItems[0]).toMatchObject({ questionId: "q1", choiceIndex: 0, attempts: 0 });
    expect(await peekAnswers()).toEqual([]);
  });

  it("precedence: permanent 403 on attempt 1 drops immediately — dropped, never quarantine-exhausted", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    const report = await flushAnswers(
      async () => {
        throw new ApiError("FORBIDDEN", "انتهت هذه المحاولة", 403);
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(report).toMatchObject({ sent: 0, failed: 0, dropped: 1, exhausted: 0, remaining: 0 });
    expect(report.droppedQueueIds).toEqual(["a1:q1"]);
    expect(report.exhaustedQueueIds).toEqual([]);
    expect(await peekAnswers()).toEqual([]);
    expect(await quarantined()).toBeNull();
    expect(queueDiagnostics().filter((e) => e.reason === "queue_exhausted")).toEqual([]);
  });

  it("precedence at the horizon edge: permanent 403 as the MAX-th attempt still drops (horizon never outranks the permanent predicate)", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    for (let i = 0; i < MAX_ATTEMPTS - 1; i += 1) await flush500();
    expect((await peekAnswers())[0].attempts).toBe(MAX_ATTEMPTS - 1);
    const report = await flushAnswers(
      async () => {
        throw new ApiError("FORBIDDEN", "انتهت هذه المحاولة", 403);
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(report).toMatchObject({ sent: 0, failed: 0, dropped: 1, exhausted: 0, remaining: 0 });
    expect(await peekAnswers()).toEqual([]);
    expect(await quarantined()).toBeNull();
    expect(queueDiagnostics().filter((e) => e.reason === "queue_exhausted")).toEqual([]);
  });

  it("pin: definitive-401 on the would-be MAX-th attempt does NOT exhaust — the attempt is recorded live, no quarantine (session death ≠ item death)", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    for (let i = 0; i < MAX_ATTEMPTS - 1; i += 1) await flush500();
    const report = await flushAnswers(
      async () => {
        throw new ApiError("UNAUTHENTICATED", "انتهت صلاحية الجلسة — سجّل الدخول من جديد", 401);
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(report).toMatchObject({ sent: 0, failed: 1, dropped: 0, exhausted: 0, remaining: 1 });
    expect(report.exhaustedQueueIds).toEqual([]);
    const items = await peekAnswers();
    expect(items).toHaveLength(1);
    expect(items[0].attempts).toBe(MAX_ATTEMPTS); // the one definitive attempt IS recorded…
    expect(await quarantined()).toBeNull(); // …but never quarantined by it
    expect(queueDiagnostics().filter((e) => e.reason === "queue_exhausted")).toEqual([]);
  });

  it("two items exhausting in one flush: both counted/listed FIFO, the single quarantine slot holds the LAST (documented overwrite)", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    await enqueueAnswer({ ...mcq("q2", 2), now: 20 });
    for (let i = 0; i < MAX_ATTEMPTS - 1; i += 1) await flush500();
    const report = await flush500();
    expect(report).toMatchObject({ sent: 0, failed: 0, dropped: 0, exhausted: 2, remaining: 0 });
    expect(report.exhaustedQueueIds).toEqual(["a1:q1", "a1:q2"]);
    expect(report.exhaustedQueueIds).toHaveLength(report.exhausted);
    expect(await peekAnswers()).toEqual([]);
    expect(await quarantined()).toMatchObject({ id: "a1:q2", choiceIndex: 2, attempts: MAX_ATTEMPTS });
    // …but BOTH exhaustions are diagnosed (the slot overwrites, the ring remembers).
    expect(queueDiagnostics().filter((e) => e.reason === "queue_exhausted")).toHaveLength(2);
  });

  it("clearAnswerQueue also wipes the failed-quarantine slot (it holds payloads)", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    for (let i = 0; i < MAX_ATTEMPTS; i += 1) await flush500();
    expect(await quarantined()).not.toBeNull();
    await clearAnswerQueue();
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_FAILED_STORAGE_KEY)).toBeNull();
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY)).toBeNull();
    expect(await peekAnswers()).toEqual([]);
  });

  it("failed-quarantine write failure: flush rejects QueueStorageError, the item stays LIVE with pre-flush attempts, no exhausted diagnostic; next flush recovers", async () => {
    await enqueueAnswer({ ...mcq("q1", 1), now: 10 });
    for (let i = 0; i < MAX_ATTEMPTS - 1; i += 1) await flush500();
    const setItem = AsyncStorage.setItem as jest.MockedFunction<typeof AsyncStorage.setItem>;
    setItem.mockRejectedValueOnce(new Error("quota exceeded"));
    await expect(flush500()).rejects.toBeInstanceOf(QueueStorageError);
    // Storage truth: nothing was removed or quarantined — the item is
    // still live at MAX-1 attempts and retries on the next flush.
    const stored = await peekAnswers();
    expect(stored).toHaveLength(1);
    expect(stored[0].attempts).toBe(MAX_ATTEMPTS - 1);
    expect(await quarantined()).toBeNull();
    expect(queueDiagnostics().filter((e) => e.reason === "queue_exhausted")).toEqual([]);
    expect(queueDiagnostics().filter((e) => e.reason === "queue_write_failed")).toHaveLength(1);
    const report = await flush500();
    expect(report).toMatchObject({ failed: 0, exhausted: 1, remaining: 0 });
    expect(await quarantined()).toMatchObject({ id: "a1:q1", attempts: MAX_ATTEMPTS });
  });
});
