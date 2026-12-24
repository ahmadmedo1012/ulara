import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { catalogApi } from "@/api/catalog";
import { studentApi } from "@/api/student";
import type { Book } from "@/api/types";
import { toast } from "@/components/ui/toast";
import LibraryScreen from "../../app/student/library";

function root() {
  const client = new QueryClient({ defaultOptions: {
    queries: { retry: false, gcTime: Infinity, staleTime: Infinity },
    mutations: { retry: false, gcTime: Infinity },
  } });
  const tree = (screen: React.ReactNode) => <QueryClientProvider client={client}><SafeAreaProvider>{screen}</SafeAreaProvider></QueryClientProvider>;
  return { client, tree };
}

afterEach(() => {
  onlineManager.setOnline(true);
  toast.hideAll();
  jest.restoreAllMocks();
});

const offlineMessage = "لا يمكن تنفيذ العملية دون اتصال بالإنترنت. اتصل ثم أعد المحاولة.";

it.each(["borrow", "return"] as const)("Library %s rejects offline presses, never replays them, and still supports deliberate online presses", async (action) => {
  const { client, tree } = root();
  const available: Book = { id: "available", title: "كتاب متاح تجريبي", author: "مؤلف تجريبي", totalCopies: 1, availableCopies: 1 };
  const borrowed: Book = { ...available, id: "borrowed", title: "كتاب مستعار تجريبي" };
  const loan = { id: "loan", book: borrowed, status: "ACTIVE" };
  jest.spyOn(catalogApi, "libraryBooks").mockResolvedValue({ data: [available], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } });
  jest.spyOn(studentApi, "loans").mockResolvedValue([loan]);
  const borrow = jest.spyOn(catalogApi, "borrow").mockResolvedValue({});
  const returnBook = jest.spyOn(catalogApi, "returnBook").mockResolvedValue({});
  const success = jest.spyOn(toast, "success");
  const error = jest.spyOn(toast, "error");
  const title = action === "borrow" ? "تعذَّرت الاستعارة" : "تعذّر الإرجاع";
  const target = action === "borrow" ? `استعارة ${available.title}` : `إرجاع ${borrowed.title}`;
  const r = await render(tree(<LibraryScreen />));
  try {
    const button = await r.findByRole("button", { name: target });
    await act(async () => onlineManager.setOnline(false));
    await fireEvent.press(button);
    expect(error).toHaveBeenCalledWith(offlineMessage, title);
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(borrow).not.toHaveBeenCalled();
    expect(returnBook).not.toHaveBeenCalled();
    await r.rerender(tree(null));
    await act(async () => { onlineManager.setOnline(true); await client.resumePausedMutations(); });
    expect(success).not.toHaveBeenCalled();
    expect(borrow).not.toHaveBeenCalled();
    expect(returnBook).not.toHaveBeenCalled();

    await r.rerender(tree(<LibraryScreen />));
    const onlineButton = await r.findByRole("button", { name: target });
    const online = jest.spyOn(onlineManager, "isOnline").mockReturnValueOnce(true).mockReturnValue(false);
    await fireEvent.press(onlineButton);
    await waitFor(() => expect(error).toHaveBeenCalledTimes(2));
    expect(error).toHaveBeenLastCalledWith(offlineMessage, title);
    expect(client.getMutationCache().getAll().some((m) => m.state.isPaused)).toBe(false);
    expect(borrow).not.toHaveBeenCalled();
    expect(returnBook).not.toHaveBeenCalled();
    online.mockRestore();
    await act(async () => { await client.resumePausedMutations(); });
    expect(success).not.toHaveBeenCalled();

    await waitFor(() => expect(r.getByRole("button", { name: target })).toBeEnabled());
    await fireEvent.press(r.getByRole("button", { name: target }));
    await waitFor(() => expect(success).toHaveBeenCalledTimes(1));
    expect(success).toHaveBeenCalledWith(
      action === "borrow" ? "تمّت الاستعارة — راجع «استعاراتي» لموعد الإرجاع." : "أُعيد الكتاب إلى المكتبة.",
      action === "borrow" ? "تمّت الاستعارة" : "تمّ الإرجاع",
    );
    expect(borrow.mock.calls).toEqual(action === "borrow" ? [[available.id]] : []);
    expect(returnBook.mock.calls).toEqual(action === "return" ? [[loan.id]] : []);
  } finally { await r.unmount(); client.clear(); }
});
