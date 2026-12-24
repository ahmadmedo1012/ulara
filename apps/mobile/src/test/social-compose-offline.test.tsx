import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { socialApi } from "@/api/social";
import { RootSheetModalProvider } from "@/components/shell/SheetModalHost";
import { toast } from "@/components/ui/toast";
import SocialScreen from "../../app/student/social";

const body = "  نص محلي محفوظ  ";
const hashtags = " #تجربة، محلي, ";
const reason = "لا يمكن نشر المنشور دون اتصال بالإنترنت. أعد المحاولة عند عودة الاتصال.";

async function openComposer() {
  const feed = jest.spyOn(socialApi, "posts").mockResolvedValue([]);
  const publish = jest.spyOn(socialApi, "createPost").mockResolvedValue({ id: "fixture-post", author: { id: "fixture-author", firstName: "طالب", lastName: "تجريبي" }, createdAt: "2026-12-24T08:00:00Z", body: body.trim() });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  const view = await render(<QueryClientProvider client={client}><SafeAreaProvider><RootSheetModalProvider><SocialScreen /></RootSheetModalProvider></SafeAreaProvider></QueryClientProvider>);
  await view.findByText("لا منشورات بعد");
  await fireEvent.press(view.getByRole("button", { name: "منشور جديد" }));
  await fireEvent.changeText(await view.findByLabelText("نص المنشور"), body);
  await fireEvent.changeText(view.getByLabelText("الوسوم (اختياري)"), hashtags);
  const submit = async () => { await fireEvent.press(view.getByRole("button", { name: "نشر" })); };
  const reconnect = async () => { await act(async () => { onlineManager.setOnline(true); await client.resumePausedMutations(); }); };
  const close = async () => { await view.unmount(); client.clear(); };
  function expectDraft() {
    expect(view.getByDisplayValue(body.trim())).toBeTruthy();
    expect(view.getByDisplayValue(hashtags.trim())).toBeTruthy();
  }
  return { view, client, publish, feed, submit, reconnect, expectDraft, close };
}

afterEach(() => { jest.restoreAllMocks(); onlineManager.setOnline(true); toast.hideAll(); });

it("never queues an offline publication, preserves both fields, and publishes once only on fresh online confirmation", async () => {
  const success = jest.spyOn(toast, "success");
  const { view, client, publish, feed, submit, reconnect, expectDraft, close } = await openComposer();
  try {
    await act(async () => onlineManager.setOnline(false));
    await submit();
    expect(view.getByText(reason)).toBeTruthy();
    expectDraft();
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(publish).not.toHaveBeenCalled();
    await reconnect();
    expectDraft();
    expect(publish).not.toHaveBeenCalled();
    expect(success).not.toHaveBeenCalled();
    await submit();
    await waitFor(() => expect(success).toHaveBeenCalledTimes(1));
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledWith({ body: body.trim(), hashtags: ["تجربة", "محلي"] });
    await waitFor(() => expect(feed).toHaveBeenCalledTimes(2));
  } finally { await close(); }
});

it("rejects a connection loss between confirmation and transport without leaving a deferred publication", async () => {
  const { view, client, publish, submit, reconnect, expectDraft, close } = await openComposer();
  try {
    const isOnline = jest.spyOn(onlineManager, "isOnline").mockReturnValueOnce(true).mockReturnValue(false);
    await submit();
    expect(await view.findByText(reason)).toBeTruthy();
    expectDraft();
    expect(client.getMutationCache().getAll().some((mutation) => mutation.state.isPaused)).toBe(false);
    expect(publish).not.toHaveBeenCalled();
    isOnline.mockRestore();
    await reconnect();
    expect(publish).not.toHaveBeenCalled();
  } finally { await close(); }
});
