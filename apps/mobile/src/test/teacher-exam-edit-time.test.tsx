import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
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

afterEach(() => {
  delete MOCK_ROUTER_PARAMS.templateId;
  toast.hideAll();
  jest.restoreAllMocks();
});

async function editTemplate() {
  MOCK_ROUTER_PARAMS.templateId = fixture.id;
  jest.spyOn(examsApi, "template").mockResolvedValue(fixture);
  jest.spyOn(examsApi, "attempts").mockResolvedValue([]);
  const save = jest.spyOn(examsApi, "updateTemplate").mockResolvedValue(fixture);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider><ExamTemplateDetail /></SafeAreaProvider>
    </QueryClientProvider>,
  );
  await fireEvent.press(await ui.findByRole("button", { name: "تعديل" }));
  await ui.findByText("تعديل القالب");
  return {
    sheet: ui,
    save,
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
      openAt: new Date("2028-02-29T12:00").toISOString(), closeAt: null,
    }));
  } finally { await close(); }
});
