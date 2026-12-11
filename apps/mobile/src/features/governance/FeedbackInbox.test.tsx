import { act, fireEvent, render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { socialApi } from "@/api/social";
import type { Paginated, PilotFeedback } from "@/api/types";
import { useSession } from "@/auth/session";
import { FeedbackInbox } from "./FeedbackInbox";

jest.mock("@/api/social", () => ({ socialApi: { feedback: jest.fn(), updateFeedback: jest.fn() } }));

function context(scope: string) {
  useSession.setState({ user: { id: "user", role: "QUALITY", currentInstitution: { id: scope } } as never });
}

function payload(note: string, page: number): Paginated<PilotFeedback> {
  return {
    data: [{ id: note, kind: "BUG", status: "open", createdAt: "2026-12-11T14:00:00.000Z", note } as PilotFeedback],
    meta: { page, limit: 30, total: 31, totalPages: 2 },
  };
}

it("uses server paging and never carries the previous institution's rows into the new one", async () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const fetch = jest.mocked(socialApi.feedback);
  fetch.mockReset().mockResolvedValueOnce(payload("تقرير المؤسسة الأولى", 1)).mockResolvedValueOnce(payload("تقرير الصفحة الثانية", 2));
  let resolve!: (data: Paginated<PilotFeedback>) => void;
  fetch.mockImplementationOnce(() => new Promise((r) => { resolve = r; }));
  context("a");
  try {
    const screen = await render(<QueryClientProvider client={qc}><FeedbackInbox kicker="الجودة" /></QueryClientProvider>);
    await screen.findByText("تقرير المؤسسة الأولى");
    await fireEvent.press(screen.getByLabelText("التالي"));
    await screen.findByText("تقرير الصفحة الثانية");
    expect(fetch).toHaveBeenNthCalledWith(2, 2, 30, undefined);
    await act(async () => context("b"));
    expect(screen.queryByText("تقرير الصفحة الثانية")).toBeNull();
    expect(fetch).toHaveBeenNthCalledWith(3, 1, 30, undefined);
    await act(async () => resolve(payload("تقرير المؤسسة الثانية", 1)));
    await screen.findByText("تقرير المؤسسة الثانية");
  } finally {
    await act(async () => useSession.setState({ user: null }));
    qc.clear();
  }
});
