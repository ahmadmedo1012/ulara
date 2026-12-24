import { act, fireEvent, render, waitFor, within } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { socialApi } from "@/api/social";
import type { Post } from "@/api/types";
import { RootSheetModalProvider } from "@/components/shell/SheetModalHost";
import { toast } from "@/components/ui/toast";
import SocialScreen from "../../app/student/social";

const addLabel = "أعجبني بهذا المنشور";
const removeLabel = "إزالة الإعجاب";
const addError = "تعذّر تسجيل الإعجاب";
const removeError = "تعذّر إلغاء الإعجاب";
const rejected = new Error("تعذّر تحديث التفاعل في الاختبار.");
const makePost = (liked: boolean): Post => ({ id: "fixture-post", author: { id: "fixture-author", firstName: "طالب", lastName: "تجريبي" }, createdAt: "2026-12-24T08:00:00Z", body: "منشور تجريبي", reactions: { like: 4, save: 2 }, myReaction: liked ? "like" : null });

async function mount(liked: boolean) {
  const feed = jest.spyOn(socialApi, "posts").mockResolvedValue([makePost(liked)]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  const view = await render(<QueryClientProvider client={client}><SafeAreaProvider><RootSheetModalProvider><SocialScreen /></RootSheetModalProvider></SafeAreaProvider></QueryClientProvider>);
  await view.findByText("منشور تجريبي");
  const close = async () => { await view.unmount(); client.clear(); };
  const count = async (label: string, text: string) => {
    const button = await view.findByRole("button", { name: label });
    expect(within(button).getByText(text)).toBeTruthy();
  };
  return { view, feed, count, close };
}

afterEach(() => { jest.restoreAllMocks(); onlineManager.setOnline(true); toast.hideAll(); });

it.each([
  { name: "Like", liked: false, initial: addLabel, during: removeLabel, pendingCount: "5", method: "react", error: addError },
  { name: "Unlike", liked: true, initial: removeLabel, during: addLabel, pendingCount: "3", method: "unreact", error: removeError },
] as const)("rolls back a rejected $name to the previously displayed state and count", async ({ liked, initial, during, pendingCount, method, error }) => {
  const transport = jest.spyOn(socialApi, method);
  let reject: () => void = () => { throw new Error("Expected request to be running"); };
  transport.mockReturnValue(new Promise((_, rejectRequest) => { reject = () => rejectRequest(rejected); }));
  const notify = jest.spyOn(toast, "error");
  const { view, count, close } = await mount(liked);
  try {
    await count(initial, "4");
    await fireEvent.press(view.getByRole("button", { name: initial }));
    await count(during, pendingCount);
    expect(transport).toHaveBeenCalledWith("fixture-post", "like");
    await act(async () => reject());
    await waitFor(() => expect(notify).toHaveBeenCalledWith(rejected.message, error));
    await count(initial, "4");
  } finally { await close(); }
});

it("restores an earlier acknowledged local Like when a later Unlike is rejected before the feed reflects it", async () => {
  const like = jest.spyOn(socialApi, "react").mockResolvedValue({});
  const unlike = jest.spyOn(socialApi, "unreact").mockRejectedValue(rejected);
  const notify = jest.spyOn(toast, "error");
  const { view, feed, count, close } = await mount(false);
  try {
    await fireEvent.press(view.getByRole("button", { name: addLabel }));
    await waitFor(() => expect(feed).toHaveBeenCalledTimes(2));
    await count(removeLabel, "5");
    await waitFor(() => expect(view.getByRole("button", { name: removeLabel })).toBeEnabled());
    await fireEvent.press(view.getByRole("button", { name: removeLabel }));
    await waitFor(() => expect(notify).toHaveBeenCalledWith(rejected.message, removeError));
    expect(like).toHaveBeenCalledTimes(1);
    expect(unlike).toHaveBeenCalledTimes(1);
    await count(removeLabel, "5");
  } finally { await close(); }
});
