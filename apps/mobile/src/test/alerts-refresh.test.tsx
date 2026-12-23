/** The quality alerts board must support pull-to-refresh like every other list screen. */
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { qualityApi } from "@/api/quality";
import { NETWORK_AR } from "@/lib/errors";
import QualityAlerts from "../../app/quality/alerts";

const mockTitle = "تنبيه تجريبي سابق";
const mockPage = {
  data: [{ id: "a1", severity: "info", category: "x", title: mockTitle, occurredAt: "2026-12-01T10:00:00.000Z" }],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1, nextCursor: null },
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((accept, fail) => { resolve = accept; reject = fail; });
  return { promise, resolve, reject };
}

jest.mock("@/api/quality", () => ({
  qualityApi: {
    alerts: jest.fn(async () => ({ alerts: [], counts: null })),
    alertsPage: jest.fn(async () => mockPage),
  },
}));

it("alerts board exposes a RefreshControl", async () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const r = await render(
    <QueryClientProvider client={qc}>
      <QualityAlerts />
    </QueryClientProvider>,
  );
  try {
    await r.findByText(mockTitle);
    const board = await waitFor(() => r.getByTestId("alerts-board"));
    expect(board.props.refreshControl).toBeTruthy();
  } finally {
    await r.unmount();
    qc.clear();
  }
});

it.each(["pull", "retry button"] as const)("keeps loaded alerts and clears a refresh error after recovery by %s", async (retry) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const failed = deferred<Awaited<ReturnType<typeof qualityApi.alertsPage>>>();
  const recovered = deferred<Awaited<ReturnType<typeof qualityApi.alertsPage>>>();
  const feed = jest.mocked(qualityApi.alertsPage);
  const summary = jest.mocked(qualityApi.alerts);
  summary.mockClear();
  // Load a row, then hold the pull-to-refresh and retry separately.
  feed.mockReset()
    .mockResolvedValueOnce(mockPage)
    .mockImplementationOnce(() => failed.promise)
    .mockImplementationOnce(() => recovered.promise);
  const r = await render(
    <QueryClientProvider client={qc}><QualityAlerts /></QueryClientProvider>,
  );
  const refreshControl = () => r.getByTestId("alerts-board").props.refreshControl.props;
  try {
    await r.findByText(mockTitle);
    expect(refreshControl().refreshing).toBe(false);
    await act(async () => refreshControl().onRefresh());
    await waitFor(() => expect(refreshControl().refreshing).toBe(true));
    expect(r.getByText(mockTitle)).toBeTruthy();

    await act(async () => failed.reject(new Error("synthetic network failure")));
    await waitFor(() => {
      expect(refreshControl().refreshing).toBe(false);
      const board = qc.getQueryCache().find({ queryKey: ["quality", "alerts", "board"], exact: false });
      expect(board?.state.status).toBe("error");
    });
    expect(r.getByText(mockTitle)).toBeTruthy();
    const failure = `تُعرض آخر التنبيهات المتاحة. ${NETWORK_AR}`;
    expect(await r.findByText(failure)).toBeTruthy();

    if (retry === "pull") await act(async () => refreshControl().onRefresh());
    else await fireEvent.press(r.getByRole("button", { name: "إعادة المحاولة" }));
    await waitFor(() => expect(refreshControl().refreshing).toBe(true));
    expect(r.getByText(mockTitle)).toBeTruthy();
    expect(r.queryByText(failure)).toBeNull();
    expect(summary).toHaveBeenCalledTimes(3);
    await act(async () => recovered.resolve({
      ...mockPage,
      data: [{ ...mockPage.data[0], title: "تنبيه بعد الاستعادة" }],
    }));
    expect(await r.findByText("تنبيه بعد الاستعادة")).toBeTruthy();
    expect(refreshControl().refreshing).toBe(false);
    expect(r.queryByText(mockTitle)).toBeNull();
    expect(r.queryByText(failure)).toBeNull();
    expect(r.queryByRole("button", { name: "إعادة المحاولة" })).toBeNull();
  } finally {
    await r.unmount();
    qc.clear();
    feed.mockReset().mockResolvedValue(mockPage);
  }
});
