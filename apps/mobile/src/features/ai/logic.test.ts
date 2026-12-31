/**
 * features/ai/logic — the pure Assistant logic net (R334 3-f).
 *
 * Pins the two state machines the chat UX rides on: the role-aware
 * suggestion pool (rotation per conversation) and the chat-turn lifecycle
 * (streaming → done / stopped / error, retry), plus quota classification,
 * citation chips, and the markdown fence splitter. No renderer, no I/O.
 */
import { describe, expect, it } from "@jest/globals";
import { splitCodeFences } from "./Markdown";
import {
  LOCAL_PROVIDER_NOTE,
  appendDelta,
  beginTurn,
  canSend,
  citationChipLabel,
  completeTurn,
  dropFailedTurn,
  failTurn,
  citationTarget,
  createDeltaBuffer,
  isQuotaError,
  nextTurnKey,
  pickSuggestions,
  regenerateTarget,
  retryTarget,
  stopTurn,
  streamingKey,
  type ChatTurn,
} from "./logic";

describe("pickSuggestions — role + rotation", () => {
  it("serves a bounded, role-aware set", () => {
    const student = pickSuggestions("student", 0, 4);
    const teacher = pickSuggestions("teacher", 0, 4);
    expect(student).toHaveLength(4);
    expect(teacher).toHaveLength(4);
    expect(student.map((s) => s.id)).not.toEqual(teacher.map((s) => s.id));
    for (const s of [...student, ...teacher]) {
      expect(s.label.trim().length).toBeGreaterThan(0);
      expect(s.prompt.trim().length).toBeGreaterThan(0);
    }
  });

  it("rotates the pool by offset — fresh chips for the next conversation", () => {
    const first = pickSuggestions("student", 0, 4).map((s) => s.id);
    const second = pickSuggestions("student", 1, 4).map((s) => s.id);
    expect(second[0]).toBe(first[1]);
    expect(second).not.toEqual(first);
  });

  it("wraps the pool without repeating a chip", () => {
    const rotated = pickSuggestions("teacher", 4, 4).map((s) => s.id);
    expect(new Set(rotated).size).toBe(4);
  });

  it("never asks for more chips than the pool holds", () => {
    expect(pickSuggestions("student", 0, 99).length).toBeLessThanOrEqual(6);
  });
});

describe("the chat turn state machine", () => {
  const start = (text: string, key = "a-1"): ChatTurn[] => beginTurn([], text, key);

  it("beginTurn appends the user message + a streaming placeholder", () => {
    const msgs = start("ما الفرق بين الكومة والطابور؟");
    expect(msgs).toHaveLength(2);
    expect(msgs[0]).toMatchObject({ role: "user", content: "ما الفرق بين الكومة والطابور؟", status: "done" });
    expect(msgs[1]).toMatchObject({ role: "assistant", content: "", status: "streaming", key: "a-1" });
    expect(canSend(msgs)).toBe(false);
    expect(streamingKey(msgs)).toBe("a-1");
  });

  it("appendDelta grows only the streaming assistant turn", () => {
    let msgs = start("س");
    msgs = appendDelta(msgs, "a-1", "الجواب");
    msgs = appendDelta(msgs, "a-1", " الجزء الثاني");
    expect(msgs[1].content).toBe("الجواب الجزء الثاني");
    // deltas after completion are ignored (a late chunk can't resurrect a turn)
    msgs = completeTurn(msgs, "a-1", { reply: "النص النهائي", messageId: "m1" });
    const frozen = appendDelta(msgs, "a-1", "متأخر");
    expect(frozen[1].content).toBe("النص النهائي");
  });

  it("completeTurn replaces the buffer with the server's reply (done wins)", () => {
    let msgs = start("س");
    msgs = appendDelta(msgs, "a-1", "ناقص بسبب انقطاع");
    msgs = completeTurn(msgs, "a-1", {
      reply: "الرد الكامل كما حفظه الخادم",
      messageId: "m9",
      engine: "local",
      model: "composer",
      citations: [{ index: 1, title: "مصدر", locator: null, url: null, snippet: "" }],
    });
    expect(msgs[1]).toMatchObject({
      status: "done",
      content: "الرد الكامل كما حفظه الخادم",
      messageId: "m9",
      model: "composer",
    });
    expect(msgs[1].citations).toHaveLength(1);
    expect(canSend(msgs)).toBe(true);
  });

  it("stopTurn keeps the partial text and marks it stopped (an honest label)", () => {
    let msgs = start("س");
    msgs = appendDelta(msgs, "a-1", "نصف جواب");
    msgs = stopTurn(msgs, "a-1");
    expect(msgs[1]).toMatchObject({ status: "stopped", content: "نصف جواب" });
    expect(retryTarget(msgs)).toEqual({ key: "a-1", prompt: "س" });
    // Once a newer question exists, the older stopped turn offers nothing.
    expect(retryTarget(beginTurn(msgs, "ص", "a-2"))).toBeNull();
    expect(canSend(msgs)).toBe(true);
  });

  it("failTurn + retryTarget + dropFailedTurn — the retry loop", () => {
    let msgs = start("السؤال الفاشل", "a-1");
    msgs = failTurn(msgs, "a-1", "تعذّر الاتصال بالخادم");
    expect(msgs[1]).toMatchObject({ status: "error", error: "تعذّر الاتصال بالخادم" });

    const target = retryTarget(msgs);
    expect(target).toEqual({ key: "a-1", prompt: "السؤال الفاشل" });

    // retry drops the failed bubble AND its user question, then re-asks
    const dropped = dropFailedTurn(msgs, "a-1");
    expect(dropped).toHaveLength(0);
    expect(retryTarget(dropped)).toBeNull();

    // a later failure wins retryTarget (the last one is the live one)
    let two = beginTurn(dropped, "سؤال ثانٍ", "a-2");
    two = failTurn(two, "a-2", "خطأ");
    expect(retryTarget(two)).toEqual({ key: "a-2", prompt: "سؤال ثانٍ" });
  });

  it("retryTarget returns null when the failed bubble lost its user turn", () => {
    const msgs = failTurn([{ key: "a-x", role: "assistant", content: "", status: "streaming" }], "a-x", "خطأ");
    expect(retryTarget(msgs)).toBeNull();
  });

  it("nextTurnKey is unique per call", () => {
    const keys = new Set([nextTurnKey("assistant"), nextTurnKey("assistant"), nextTurnKey("user")]);
    expect(keys.size).toBe(3);
  });
});

describe("quota classification", () => {
  it("treats only the Arabic quota marker as the daily limit, not a bare 429", () => {
    expect(isQuotaError({ status: 429, message: "طلبات كثيرة" })).toBe(false);
    expect(isQuotaError({ status: 200, message: "وصلتَ حدَّ الأسئلة اليوميّ — عُد غدًا" })).toBe(true);
    expect(isQuotaError({ status: 500, message: "خطأ في الخادم" })).toBe(false);
    expect(isQuotaError(null)).toBe(false);
  });
});

describe("citation chips", () => {
  it("labels with the locator when present, plain title otherwise", () => {
    expect(citationChipLabel({ index: 1, title: "محاضرة ٢", locator: "ص ٥", url: null, snippet: "" })).toBe(
      "محاضرة ٢ (ص ٥)",
    );
    expect(citationChipLabel({ index: 2, title: "ملف", locator: null, url: null, snippet: "" })).toBe("ملف");
    expect(citationChipLabel({ index: 3, title: "  ", locator: " ", url: null, snippet: "" })).toBe("مصدر");
  });

  const cite = (url: string | null) => ({ index: 1, title: "t", locator: null, url, snippet: "" });

  it("opens web pages, and both lecture link forms inside the app", () => {
    expect(citationTarget(cite("https://x.example"), "student")).toEqual({ kind: "web", url: "https://x.example" });
    expect(citationTarget(cite("/student/lectures/lec_1?t=195"), "student")).toEqual({ kind: "lecture", lectureId: "lec_1", t: 195 });
    expect(citationTarget(cite("/student/lectures?lecture=lec-1&t=0"), "student")).toEqual({ kind: "lecture", lectureId: "lec-1", t: 0 });
    expect(citationTarget(cite("/student/lectures/lec1"), "student")).toEqual({ kind: "lecture", lectureId: "lec1" });
  });

  it("leaves everything else informational", () => {
    for (const url of [null, "", "javascript:alert(1)", "httpx://x", "/admin/users", "/student/lectures/a/../../owner", "//evil.example"]) {
      expect(citationTarget(cite(url), "student")).toBeNull();
    }
    // The lecture player sits behind the student role gate.
    expect(citationTarget(cite("/student/lectures/lec1?t=1"), "teacher")).toBeNull();
  });
});

describe("delta batching", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("applies the first delta at once and coalesces the rest without losing text", () => {
    const applied: string[] = [];
    const buffer = createDeltaBuffer((t) => applied.push(t), 50);
    buffer.push("a");
    expect(applied).toEqual(["a"]);
    for (const d of ["b", "c", "d"]) buffer.push(d);
    expect(applied).toEqual(["a"]);
    jest.advanceTimersByTime(50);
    expect(applied).toEqual(["a", "bcd"]);
    buffer.push("e");
    buffer.flush();
    buffer.push("f");
    buffer.cancel();
    jest.advanceTimersByTime(500);
    expect(applied).toEqual(["a", "bcd", "e"]);
  });
});

describe("splitCodeFences — streaming-safe markdown fences", () => {
  it("separates prose and code, keeping the language tag", () => {
    const segments = splitCodeFences("شرح:\n\n```ts\nconst x = 1;\n```\n\nوخلاصة.");
    expect(segments).toEqual([
      { kind: "prose", text: "شرح:" },
      { kind: "code", text: "const x = 1;", lang: "ts" },
      { kind: "prose", text: "وخلاصة." },
    ]);
  });

  it("renders an unterminated fence (mid-stream) as a live code block", () => {
    const segments = splitCodeFences("جارٍ الكتابة:\n```py\nprint(");
    expect(segments).toEqual([
      { kind: "prose", text: "جارٍ الكتابة:" },
      { kind: "code", text: "print(", lang: "py" },
    ]);
  });

  it("handles multiple fences and empty input", () => {
    expect(splitCodeFences("```\na\n```\n```\nb\n```")).toEqual([
      { kind: "code", text: "a", lang: undefined },
      { kind: "code", text: "b", lang: undefined },
    ]);
    expect(splitCodeFences("")).toEqual([]);
    expect(splitCodeFences("نص عادي فقط")).toEqual([{ kind: "prose", text: "نص عادي فقط" }]);
  });
});

describe("LOCAL_PROVIDER_NOTE", () => {
  it("the local-mode note stays the honest setup pointer", () => {
    expect(LOCAL_PROVIDER_NOTE).toContain("قالبيّة");
    expect(LOCAL_PROVIDER_NOTE).toContain("حتى تفعيل مزوّد خارجي حقيقي");
  });
});

describe("regenerateTarget", () => {
  const user = (key: string, content: string) => ({ key, role: "user" as const, content, status: "done" as const });
  const answer = (key: string) => ({ key, role: "assistant" as const, content: "ج", status: "done" as const, messageId: key });

  it("offers the newest answer and drops its whole exchange", () => {
    const log = [user("u1", "س١"), answer("a1"), user("u2", "س٢"), answer("a2"), answer("a3")];
    expect(regenerateTarget(log)).toEqual({ key: "a3", prompt: "س٢", before: log.slice(0, 2) });
  });

  it("offers nothing while the newest turn is unfinished or unsaved", () => {
    expect(regenerateTarget([])).toBeNull();
    expect(regenerateTarget([user("u1", "س"), { ...answer("a1"), status: "streaming" as const }])).toBeNull();
    expect(regenerateTarget([user("u1", "س"), { ...answer("a1"), messageId: undefined }])).toBeNull();
  });
});
