import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { examsApi, type ExamTemplateRow } from "@/api/exams";
import { toast } from "@/components/ui/toast";
import ExamTemplateDetail from "../../app/teacher/exams/[templateId]";
import { MOCK_ROUTER_PARAMS } from "./setup";

const fixture: ExamTemplateRow = {
  id: "exam-fixture",
  title: "قالب اختبار تجريبي",
  kind: "QUIZ",
  status: "DRAFT",
  durationMin: 60,
  passingScore: 50,
  randomized: false,
};

let mockInstitutionScope: string | null = null;
jest.mock("@/hooks/useInstitutionScope", () => ({ useInstitutionScope: () => mockInstitutionScope }));

afterEach(() => {
  mockInstitutionScope = null;
  delete MOCK_ROUTER_PARAMS.templateId;
  toast.hideAll();
  jest.restoreAllMocks();
});

async function editTemplate(row = fixture) {
  MOCK_ROUTER_PARAMS.templateId = row.id;
  const read = jest.spyOn(examsApi, "template").mockResolvedValue(row);
  jest.spyOn(examsApi, "attempts").mockResolvedValue([]);
  const save = jest.spyOn(examsApi, "updateTemplate").mockResolvedValue(row);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const tree = () => (
    <QueryClientProvider client={client}>
      <SafeAreaProvider><ExamTemplateDetail /></SafeAreaProvider>
    </QueryClientProvider>
  );
  const ui = await render(tree());
  await fireEvent.press(await ui.findByRole("button", { name: "تعديل" }));
  await ui.findByText("تعديل القالب");
  return {
    sheet: ui,
    read,
    save,
    client,
    rerender: () => ui.rerender(tree()),
    close: async () => { await ui.unmount(); client.clear(); },
  };
}

it.each([
  { label: "الفتح", date: "2027-02-29", time: "09:00", payload: "openAt" },
  { label: "الإغلاق", date: "2027-04-31", time: "11:30", payload: "closeAt" },
  { label: "الفتح", date: "2027-04-30", time: "24:00", payload: "openAt" },
])("does not roll over $label $date $time; preserves the draft and sends one corrected edit", async ({ label, date, time, payload }) => {
  const { sheet, save, close } = await editTemplate();
  const error = `قيمة تاريخ ${label} أو وقته غير صالحة.`;
  try {
    await fireEvent.changeText(sheet.getByLabelText(`تاريخ ${label}`), date);
    await fireEvent.changeText(sheet.getByLabelText(`وقت ${label}`), time);
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    await waitFor(() => expect(Boolean(sheet.queryByText(error)) || save.mock.calls.length > 0).toBe(true));
    expect(save.mock.calls).toEqual([]);
    expect(sheet.getByText(error)).toBeTruthy();
    expect(sheet.getByLabelText(`تاريخ ${label}`)).toHaveDisplayValue(date);
    expect(sheet.getByLabelText(`وقت ${label}`)).toHaveDisplayValue(time);

    await fireEvent.changeText(sheet.getByLabelText(`تاريخ ${label}`), "2028-02-29");
    await fireEvent.changeText(sheet.getByLabelText(`وقت ${label}`), "09:30");
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save).toHaveBeenCalledWith(fixture.id, expect.objectContaining({
      [payload]: new Date("2028-02-29T09:30").toISOString(),
    }));
  } finally { await close(); }
});

it("keeps a blank date unset and an omitted time at noon local", async () => {
  const { sheet, save, close } = await editTemplate();
  try {
    await fireEvent.changeText(sheet.getByLabelText("تاريخ الفتح"), "2028-02-29");
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save).toHaveBeenCalledWith(fixture.id, expect.objectContaining({
      openAt: new Date("2028-02-29T12:00").toISOString(),
    }));
    expect(save.mock.calls[0][1]).not.toHaveProperty("closeAt");
  } finally { await close(); }
});

const repeatedWindow = {
  openAt: "2027-11-07T05:30:00.000Z",
  closeAt: "2027-11-07T06:30:30.123Z",
};

it("preserves both ordered instants when a title-only edit has equal displayed fall-back times", async () => {
  const { sheet, save, close } = await editTemplate({ ...fixture, ...repeatedWindow });
  try {
    if (Intl.DateTimeFormat().resolvedOptions().timeZone === "America/New_York") {
      expect(sheet.getByLabelText("وقت الفتح")).toHaveDisplayValue("01:30");
      expect(sheet.getByLabelText("وقت الإغلاق")).toHaveDisplayValue("01:30");
    }
    const title = "عنوان الاختبار بعد التعديل";
    await fireEvent.changeText(sheet.getByLabelText("عنوان القالب"), title);
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save).toHaveBeenCalledWith(fixture.id, expect.objectContaining({ title }));
    const sent = save.mock.calls[0][1];
    expect(sent).not.toHaveProperty("openAt");
    expect(sent).not.toHaveProperty("closeAt");
    const merged = { ...repeatedWindow, ...sent };
    expect(Date.parse(merged.closeAt)).toBeGreaterThan(Date.parse(merged.openAt));
  } finally { await close(); }
});

it("reparses a changed closing time without changing the untouched later occurrence", async () => {
  const openAt = "2027-11-07T06:15:30.123Z";
  const storedCloseAt = "2027-11-07T06:45:00.000Z";
  const { sheet, save, close } = await editTemplate({ ...fixture, openAt, closeAt: storedCloseAt });
  try {
    if (Intl.DateTimeFormat().resolvedOptions().timeZone === "America/New_York") {
      expect(sheet.getByLabelText("وقت الفتح")).toHaveDisplayValue("01:15");
    }
    await fireEvent.changeText(sheet.getByLabelText("تاريخ الإغلاق"), "2027-11-07");
    await fireEvent.changeText(sheet.getByLabelText("وقت الإغلاق"), "11:30");
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const closeAt = new Date("2027-11-07T11:30").toISOString();
    expect(save).toHaveBeenCalledWith(fixture.id, expect.objectContaining({ closeAt }));
    const sent = save.mock.calls[0][1];
    expect(sent).not.toHaveProperty("openAt");
    const merged = { openAt, closeAt: storedCloseAt, ...sent };
    expect(Date.parse(merged.closeAt)).toBeGreaterThan(Date.parse(merged.openAt));
  } finally { await close(); }
});

it("allows an intentional clear of a stored closing time without rewriting the opening instant", async () => {
  const { sheet, save, close } = await editTemplate({ ...fixture, ...repeatedWindow });
  try {
    await fireEvent.changeText(sheet.getByLabelText("تاريخ الإغلاق"), "");
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save).toHaveBeenCalledWith(fixture.id, expect.objectContaining({
      closeAt: null,
    }));
    expect(save.mock.calls[0][1]).not.toHaveProperty("openAt");
  } finally { await close(); }
});

it.each([
  { name: "verified reply", replyId: fixture.id, replyOpenValid: true, updated: true },
  { name: "different id", replyId: "other-exam", replyOpenValid: true, updated: false },
  { name: "malformed window", replyId: fixture.id, replyOpenValid: false, updated: false },
])("never resends an untouched window while reopening with a $name and held refetch", async ({ replyId, replyOpenValid, updated }) => {
  const local = "2028-02-29";
  const openBefore = new Date(`${local}T09:00`).toISOString();
  const openSaved = new Date(`${local}T11:00`).toISOString();
  const question = { id: "q-reopen", type: "ESSAY", prompt: "سؤال تجريبي يبقى محفوظاً", difficulty: "EASY" as const, points: 2 };
  const before = { ...fixture, openAt: openBefore, closeAt: null, questions: [question] };
  const correct = { ...fixture, openAt: openSaved, closeAt: null };
  const returnedTitle = "بيانات القالب بعد الحفظ";
  const reply = {
    ...correct, id: replyId, title: returnedTitle, durationMin: 75, status: "PENDING_REVIEW",
    openAt: replyOpenValid ? openSaved : "2028-02-31T09:00:00.000Z", questions: [],
  };
  const { sheet, read, save, client, close } = await editTemplate(before);
  const detailKey = ["exams", "template", fixture.id, null] as const;
  const otherKey = ["exams", "template", fixture.id, "other-institution"] as const;
  const other = { ...before, title: "Other institution fixture" };
  client.setQueryData(otherKey, other);
  let releaseRefetch!: (row: typeof before) => void;
  const pending = new Promise<typeof before>(resolve => { releaseRefetch = resolve; });
  read.mockImplementation(() => pending);
  save.mockResolvedValueOnce(reply).mockResolvedValue(correct);
  try {
    await fireEvent.changeText(sheet.getByLabelText("وقت الفتح"), "11:00");
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    await waitFor(() => expect(sheet.queryByText("تعديل القالب")).toBeNull());
    expect(save.mock.calls[0][1]).toMatchObject({ openAt: openSaved });
    expect(save.mock.calls[0][1]).not.toHaveProperty("closeAt");
    await waitFor(() => expect(read.mock.calls.length).toBeGreaterThan(1));
    expect(client.getQueryData(detailKey)).toMatchObject({
      openAt: updated ? openSaved : openBefore,
      questions: [question],
      title: replyId === fixture.id ? returnedTitle : fixture.title,
      status: replyId === fixture.id ? reply.status : fixture.status,
    });
    expect(client.getQueryData(otherKey)).toEqual(other);
    expect(sheet.getByText(question.prompt)).toBeTruthy();
    await fireEvent.press(sheet.getByRole("button", { name: "تعديل" }));
    expect(await sheet.findByLabelText("وقت الفتح")).toHaveDisplayValue(updated ? "11:00" : "09:00");
    const title = "تعديل عنوان مع إعادة فتح سريعة";
    await fireEvent.changeText(sheet.getByLabelText("عنوان القالب"), title);
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save.mock.calls[1][1]).toMatchObject({ title });
    expect(save.mock.calls[1][1]).not.toHaveProperty("openAt");
    expect(save.mock.calls[1][1]).not.toHaveProperty("closeAt");
  } finally {
    await close();
    releaseRefetch({ ...before, openAt: openSaved });
  }
});

it("leaves a failed edit visible and does not change its cached window", async () => {
  const { sheet, read, save, client, close } = await editTemplate({ ...fixture, ...repeatedWindow });
  const error = "تعذّر حفظ التوقيت التجريبي.";
  save.mockRejectedValueOnce(new Error(error));
  try {
    await fireEvent.changeText(sheet.getByLabelText("وقت الفتح"), "11:00");
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    expect(await sheet.findByText(error)).toBeTruthy();
    expect(sheet.getByLabelText("وقت الفتح")).toHaveDisplayValue("11:00");
    expect(client.getQueryData(["exams", "template", fixture.id, null])).toMatchObject(repeatedWindow);
    expect(read).toHaveBeenCalledTimes(1);
  } finally { await close(); }
});

it("applies an in-flight successful reply only to the institution scope that submitted it", async () => {
  const openAt = new Date("2028-02-29T09:00").toISOString();
  const newOpenAt = new Date("2028-02-29T11:00").toISOString();
  const before = { ...fixture, openAt, closeAt: null };
  const reply = { ...before, openAt: newOpenAt };
  const { sheet, read, save, client, rerender, close } = await editTemplate(before);
  const submittedKey = ["exams", "template", fixture.id, null] as const;
  const activeKey = ["exams", "template", fixture.id, "other-scope"] as const;
  const other = { ...before, title: "قالب من جهة تعليمية أخرى" };
  client.setQueryData(activeKey, other);
  let resolveSave!: (row: typeof reply) => void;
  let resolveRead!: (row: typeof before) => void;
  save.mockImplementationOnce(() => new Promise(resolve => { resolveSave = resolve; }));
  const heldRead = new Promise<typeof before>(resolve => { resolveRead = resolve; });
  read.mockImplementation(() => heldRead);
  try {
    await fireEvent.changeText(sheet.getByLabelText("وقت الفتح"), "11:00");
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    mockInstitutionScope = "other-scope";
    await rerender();
    expect(client.getQueryData(activeKey)).toEqual(other);
    await act(async () => resolveSave(reply));
    await waitFor(() => expect(client.getQueryData(submittedKey)).toMatchObject({ openAt: newOpenAt }));
    expect(client.getQueryData(activeKey)).toEqual(other);
  } finally {
    await close();
    resolveRead(before);
  }
});

it.each(["institution", "template"])("discards an idle draft when the active %s changes", async (dimension) => {
  const old = { ...fixture, title: "مسودة الجهة الأولى", openAt: new Date("2028-02-29T09:00").toISOString(), closeAt: null };
  const otherId = dimension === "template" ? "other-template" : fixture.id;
  const otherScope = dimension === "institution" ? "another-institution" : null;
  const other = { ...old, id: otherId, title: "قالب جديد من السياق الآخر" };
  const { sheet, read, save, client, rerender, close } = await editTemplate(old);
  client.setQueryData(["exams", "template", otherId, otherScope], other);
  let resolveRead!: (row: typeof other) => void;
  const heldRead = new Promise<typeof other>(resolve => { resolveRead = resolve; });
  read.mockImplementation(() => heldRead);
  try {
    await fireEvent.changeText(sheet.getByLabelText("عنوان القالب"), "نص قديم لا ينبغي نقله");
    mockInstitutionScope = otherScope;
    MOCK_ROUTER_PARAMS.templateId = otherId;
    await rerender();
    expect(sheet.getByText(other.title)).toBeTruthy();
    expect(sheet.queryByLabelText("عنوان القالب")).toBeNull();
    expect(save).not.toHaveBeenCalled();
    mockInstitutionScope = null;
    MOCK_ROUTER_PARAMS.templateId = fixture.id;
    await rerender();
    expect(sheet.queryByLabelText("عنوان القالب")).toBeNull();
    mockInstitutionScope = otherScope;
    MOCK_ROUTER_PARAMS.templateId = otherId;
    await rerender();
    await fireEvent.press(sheet.getByRole("button", { name: "تعديل" }));
    expect(await sheet.findByLabelText("عنوان القالب")).toHaveDisplayValue(other.title);
  } finally {
    await close();
    resolveRead(other);
  }
});

it.each([true, false])("does not let a settled old mutation (success=%s) affect the new editor", async (success) => {
  const old = { ...fixture, title: "قالب الجهة الأولى", openAt: new Date("2028-02-29T09:00").toISOString(), closeAt: null };
  const other = { ...old, title: "قالب الجهة الثانية" };
  const { sheet, read, save, client, rerender, close } = await editTemplate(old);
  const activeKey = ["exams", "template", fixture.id, "another-institution"] as const;
  client.setQueryData(activeKey, other);
  let resolveSave!: (row: typeof old) => void;
  let rejectSave!: (error: Error) => void;
  let resolveRead!: (row: typeof other) => void;
  const heldRead = new Promise<typeof other>(resolve => { resolveRead = resolve; });
  read.mockImplementation(() => heldRead);
  save.mockImplementationOnce(() => new Promise((resolve, reject) => { resolveSave = resolve; rejectSave = reject; }));
  const error = "خطأ من محاولة قديمة";
  const onSuccessToast = jest.spyOn(toast, "success");
  try {
    await fireEvent.changeText(sheet.getByLabelText("وقت الفتح"), "11:00");
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await fireEvent.press(sheet.getByRole("button", { name: "إغلاق" }));
    mockInstitutionScope = "another-institution";
    await rerender();
    await fireEvent.press(sheet.getByRole("button", { name: "تعديل" }));
    const draft = "مسودة جديدة في سياق مختلف";
    await fireEvent.changeText(await sheet.findByLabelText("عنوان القالب"), draft);
    expect(sheet.getByRole("button", { name: "حفظ التعديل" })).toBeTruthy();
    await act(async () => {
      if (success) resolveSave({ ...old, openAt: new Date("2028-02-29T11:00").toISOString() });
      else rejectSave(new Error(error));
    });
    await waitFor(() => expect(sheet.getByLabelText("عنوان القالب")).toHaveDisplayValue(draft));
    expect(sheet.queryByText(error)).toBeNull();
    expect(onSuccessToast).not.toHaveBeenCalled();
    expect(sheet.getByRole("button", { name: "حفظ التعديل" })).toBeTruthy();
    expect(client.getQueryData(activeKey)).toEqual(other);
    expect(client.getQueryState(activeKey)?.isInvalidated).toBe(false);
  } finally {
    await close();
    resolveRead(other);
  }
});

const offlineSaveMessage = "لا يمكن حفظ التعديل دون اتصال بالإنترنت. اتصل ثم أعد المحاولة.";

it("requires a new Save after reconnect and preserves a draft submitted on a known offline link", async () => {
  const { sheet, save, client, close } = await editTemplate();
  const wasOnline = onlineManager.isOnline();
  const title = "عنوان ينتظر حفظاً صريحاً";
  try {
    await fireEvent.changeText(sheet.getByLabelText("عنوان القالب"), title);
    await act(async () => onlineManager.setOnline(false));
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    const mutationCount = client.getMutationCache().getAll().length;
    const hasOfflineMessage = Boolean(sheet.queryByText(offlineSaveMessage));
    expect(save).not.toHaveBeenCalled();

    await act(async () => { onlineManager.setOnline(true); await client.resumePausedMutations(); });
    expect(save).not.toHaveBeenCalled();
    expect(mutationCount).toBe(0);
    expect(hasOfflineMessage).toBe(true);
    expect(sheet.getByLabelText("عنوان القالب")).toHaveDisplayValue(title);
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    await waitFor(() => expect(sheet.queryByText("تعديل القالب")).toBeNull());
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(fixture.id, expect.objectContaining({ title }));
  } finally {
    await close();
    onlineManager.setOnline(wasOnline);
  }
});

it("does not pause or write when the link drops between Save's precheck and execution", async () => {
  const { sheet, save, client, close } = await editTemplate();
  const observed = jest.spyOn(onlineManager, "isOnline").mockReturnValueOnce(true).mockReturnValue(false);
  try {
    await fireEvent.press(sheet.getByRole("button", { name: "حفظ التعديل" }));
    const [execution] = client.getMutationCache().getAll();
    expect(execution?.state.isPaused).toBe(false);
    expect(await sheet.findByText(offlineSaveMessage)).toBeTruthy();
    expect(execution?.state.status).toBe("error");
    expect(save).not.toHaveBeenCalled();
  } finally {
    observed.mockRestore();
    await act(async () => { await client.resumePausedMutations(); });
    const callsAfterReconnect = save.mock.calls.length;
    await close();
    expect(callsAfterReconnect).toBe(0);
  }
});

it.each(["PUBLISHED", "CLOSED"] as const)("offers no edit on a %s template, which the server always refuses", async (status) => {
  MOCK_ROUTER_PARAMS.templateId = fixture.id;
  jest.spyOn(examsApi, "template").mockResolvedValue({ ...fixture, status });
  jest.spyOn(examsApi, "attempts").mockResolvedValue([]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider><ExamTemplateDetail /></SafeAreaProvider>
    </QueryClientProvider>,
  );
  try {
    expect(await ui.findByRole("button", { name: "استنساخ" })).toBeTruthy();
    expect(ui.queryByRole("button", { name: "تعديل" })).toBeNull();
    expect(ui.getByText(/ولا يمكن تعديله/)).toBeTruthy();
  } finally { await ui.unmount(); client.clear(); }
});
