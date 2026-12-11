import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useSession } from "@/auth/session";
import { studentApi } from "@/api/student";
import { NotificationsScreen } from "./NotificationsScreen";

it("offers mark-all-read on the embedded Quality inbox and uses the real cursor contract", async () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const feed = jest.spyOn(studentApi, "notificationsCursor").mockResolvedValue({
    data: [{ id: "n1", type: "ACADEMIC", title: "تنبيه للمراجعة", createdAt: "2026-12-11T14:00:00.000Z", readAt: null }],
    meta: { page: 1, limit: 30, total: 1, totalPages: 1, nextCursor: null, unread: 1 },
  });
  const fetch = jest.mocked(globalThis.fetch);
  fetch.mockClear();
  useSession.setState({ user: { id: "quality", role: "QUALITY" } as never });
  try {
    const r = await render(<QueryClientProvider client={qc}><NotificationsScreen embedded /></QueryClientProvider>);
    await r.findByText("تنبيه للمراجعة");
    expect(feed).toHaveBeenCalledWith("", 30);
    await fireEvent.press(r.getByLabelText("تعليم الكل كمقروء"));
    await waitFor(() => expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/notifications\/read-all$/), expect.objectContaining({ method: "POST" })));
  } finally {
    await act(async () => useSession.setState({ user: null }));
    feed.mockRestore();
    qc.clear();
  }
});
