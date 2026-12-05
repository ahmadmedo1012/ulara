/** The quality alerts board must support pull-to-refresh like every other list screen. */
import { render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import QualityAlerts from "../../app/quality/alerts";

const mockPage = {
  rows: [{ id: "a1", severity: "info", category: "x", title: "تنبيه", occurredAt: "2026-12-01T10:00:00.000Z" }],
  total: 1,
  nextCursor: null,
};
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
  const board = await waitFor(() => r.getByTestId("alerts-board"));
  expect(board.props.refreshControl).toBeTruthy();
});
