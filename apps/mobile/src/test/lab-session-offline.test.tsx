import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { catalogApi } from "@/api/catalog";
import { studentApi } from "@/api/student";
import { RootSheetModalProvider } from "@/components/shell/SheetModalHost";
import { toast } from "@/components/ui/toast";
import LabsScreen from "../../app/student/labs";

const lab = "معمل تجريبي";
const typed = "تجربة بالاسم الذي كتبته";
const reason = "لا يمكن تسجيل الجلسة دون اتصال بالإنترنت. أعد المحاولة عند عودة الاتصال.";

async function openExperiment() {
  const getHistory = jest.spyOn(studentApi, "labSessions").mockResolvedValue([]);
  const record = jest.spyOn(studentApi, "recordLab").mockResolvedValue({ id: "local", experimentName: typed });
  jest.spyOn(catalogApi, "labs").mockResolvedValue([{ id: "lab", name: lab, experiments: [{ id: "exp", name: "تجربة" }] }]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  const view = await render(<QueryClientProvider client={client}><SafeAreaProvider><RootSheetModalProvider><LabsScreen /></RootSheetModalProvider></SafeAreaProvider></QueryClientProvider>);
  await fireEvent.press(await view.findByLabelText(`معمل: ${lab}`));
  await fireEvent.press(await view.findByRole("button", { name: "بدء تجربة" }));
  await fireEvent.changeText(await view.findByDisplayValue("تجربة"), typed);
  const submit = async () => { await fireEvent.press(view.getByRole("button", { name: "تسجيل الجلسة" })); };
  const close = async () => { await view.unmount(); client.clear(); };
  return { view, client, record, getHistory, submit, close };
}

afterEach(() => { jest.restoreAllMocks(); onlineManager.setOnline(true); toast.hideAll(); });

it("keeps the typed name, never enqueues offline, and records just once after a fresh online confirmation", async () => {
  const success = jest.spyOn(toast, "success");
  const { view, client, record, submit, getHistory, close } = await openExperiment();
  try {
    await act(async () => onlineManager.setOnline(false));
    await submit();
    expect(view.getByText(reason)).toBeTruthy();
    expect(view.getByDisplayValue(typed)).toBeTruthy();
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(record).not.toHaveBeenCalled();
    await act(async () => { onlineManager.setOnline(true); await client.resumePausedMutations(); });
    expect(record).not.toHaveBeenCalled();
    expect(view.getByDisplayValue(typed)).toBeTruthy();
    await submit();
    await waitFor(() => expect(success).toHaveBeenCalledTimes(1));
    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith("lab", typed);
    await waitFor(() => expect(getHistory).toHaveBeenCalledTimes(2));
  } finally { await close(); }
});

it("rechecks online status just before transport and does not queue a raced confirmation", async () => {
  const { view, client, record, submit, close } = await openExperiment();
  try {
    const isOnline = jest.spyOn(onlineManager, "isOnline").mockReturnValueOnce(true).mockReturnValue(false);
    await submit();
    expect(await view.findByText(reason)).toBeTruthy();
    expect(record).not.toHaveBeenCalled();
    expect(view.getByDisplayValue(typed)).toBeTruthy();
    expect(client.getMutationCache().getAll().some((mutation) => mutation.state.isPaused)).toBe(false);
    isOnline.mockRestore();
    await act(async () => { onlineManager.setOnline(true); await client.resumePausedMutations(); });
    expect(record).not.toHaveBeenCalled();
  } finally { await close(); }
});
