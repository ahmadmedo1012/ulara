/** A save that answers late must not clear a form that has since been changed. */
import { act, fireEvent, render, renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { adminApi } from "@/api/admin";
import { toast } from "@/components/ui/toast";
import { useSheetMark } from "@/hooks/useSheetMark";
import AdminFaculties from "../../app/admin/(tabs)/faculties";
import AdminInvites from "../../app/admin/invites";

jest.mock("@/hooks/useInstitutionScope", () => ({ useInstitutionScope: () => null }));

afterEach(() => {
  toast.hideAll();
  jest.restoreAllMocks();
});

it("faculty form: the first save answering late leaves the second one typed", async () => {
  jest.spyOn(adminApi, "faculties").mockResolvedValue([] as never);
  let reply = () => {};
  const save = jest.spyOn(adminApi, "createFaculty").mockImplementation(
    () => new Promise((resolve) => { reply = () => resolve({} as never); }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><AdminFaculties /></SafeAreaProvider></QueryClientProvider>,
  );
  try {
    await fireEvent.press((await ui.findAllByRole("button", { name: "كلية جديدة" }))[0]!);
    await fireEvent.changeText(ui.getByLabelText("اسم الكلّيّة"), "العلوم");
    await fireEvent.changeText(ui.getByLabelText("المدينة"), "طرابلس");
    await fireEvent.press(ui.getByRole("button", { name: "إضافة الكلّيّة" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await fireEvent.press(ui.getByRole("button", { name: "إغلاق" }));
    await fireEvent.press(ui.getAllByRole("button", { name: "كلية جديدة" })[0]!);
    await fireEvent.changeText(ui.getByLabelText("اسم الكلّيّة"), "الهندسة");
    await act(async () => reply());
    expect(ui.getByLabelText("اسم الكلّيّة").props.value).toBe("الهندسة");
  } finally {
    await ui.unmount();
    client.clear();
  }
});

async function sheet() {
  const hook = await renderHook(
    ({ open, text }: { open: boolean; text: string }) => useSheetMark(open, [text]),
    { initialProps: { open: true, text: "أولى" } },
  );
  const reply = hook.result.current();
  const show = async (open: boolean, text: string) => act(async () => hook.rerender({ open, text }));
  return { reply, show };
}

it("the sheet that sent it is still up: the reply owns it", async () => {
  const { reply, show } = await sheet();
  await show(true, "أولى وأكثر");
  expect(reply()).toBe(true);
});

it("reopened and retyped: the reply leaves it alone", async () => {
  const { reply, show } = await sheet();
  await show(false, "أولى");
  await show(true, "ثانية");
  expect(reply()).toBe(false);
});

it("reopened with exactly what was sent: it is cleared, not left to be saved twice", async () => {
  const { reply, show } = await sheet();
  await show(false, "أولى");
  await show(true, "أولى");
  expect(reply()).toBe(true);
});

it("invite form: the first reply leaves a second, changed invite on screen", async () => {
  jest.spyOn(adminApi, "invites").mockResolvedValue([] as never);
  jest.spyOn(adminApi, "faculties").mockResolvedValue([] as never);
  let reply = () => {};
  const save = jest.spyOn(adminApi, "createInvite").mockImplementation(
    () => new Promise((resolve) => { reply = () => resolve({} as never); }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><AdminInvites /></SafeAreaProvider></QueryClientProvider>,
  );
  try {
    await fireEvent.press((await ui.findAllByRole("button", { name: "دعوة جديدة" }))[0]!);
    await fireEvent.press(ui.getByRole("button", { name: "إنشاء الدعوة" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await fireEvent.press(ui.getByRole("button", { name: "إغلاق" }));
    await fireEvent.press(ui.getAllByRole("button", { name: "دعوة جديدة" })[0]!);
    await fireEvent.changeText(ui.getByLabelText("صلاحية الأيام"), "30");
    await act(async () => reply());
    expect(ui.getByLabelText("صلاحية الأيام").props.value).toBe("30");
  } finally {
    await ui.unmount();
    client.clear();
  }
});
