import { examWindowState, fmtClock, isTerminalSubmitError, restoreSavedAnswers } from "./more";

it("keeps choice index zero and original text when resuming the actual scalar exam wire", () => {
  expect(restoreSavedAnswers([
    { questionId: "q1", value: 0 },
    { questionId: "q2", value: "  إجابة محفوظة  " },
    { questionId: "q3", value: null },
    { questionId: "q4", value: { choiceIndex: -1 } },
    { questionId: "q5", value: { choiceIndex: 2 } },
    { questionId: "q6", value: 1.5 },
    { questionId: "q7", value: "    " },
  ])).toEqual({ q1: { choiceIndex: 0 }, q2: { answerText: "  إجابة محفوظة  " }, q5: { choiceIndex: 2 } });
});

it("keeps backend exam closing boundaries and treats network failures as retryable", () => {
  const closeAt = "2026-12-11T14:00:00.000Z";
  expect(examWindowState({ closeAt }, Date.parse(closeAt))).toBe("open");
  expect(examWindowState({ closeAt }, Date.parse(closeAt) + 1)).toBe("closed");
  expect(isTerminalSubmitError(new Error("تم تسليم هذه المحاولة مسبقاً"))).toBe(true);
  expect(isTerminalSubmitError(new Error("انتهى وقت هذه المحاولة"))).toBe(true);
  expect(isTerminalSubmitError(new Error("تعذّر الاتصال بالخادم"))).toBe(false);
  expect(fmtClock(65.9)).toBe("1:05");
});
