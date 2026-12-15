/**
 * R334 B8 — the offline exam-answer queue unit tests: enqueue/peek/flush,
 * stable-id conflict (newest wins), failure retry, permanent-drop, and
 * single-flight flush. AsyncStorage rides the global jest mock.
 */
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ApiError } from "@/api/client";
import {
  ANSWER_QUEUE_STORAGE_KEY,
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
  it("persists under the documented key as JSON", async () => {
    await enqueueAnswer(mcq("q1", 1));
    const raw = await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY);
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw as string) as QueuedAnswer[];
    expect(parsed).toHaveLength(1);
    expect(parsed[0].id).toBe("a1:q1");
  });
});
