import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Achievements from "../../app/achievements";

it("renders backend-supplied Arabic name and server rank in the achievements leaderboard", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const request = jest.spyOn(globalThis, "fetch");
  const baseline = request.getMockImplementation();
  request.mockImplementation((url, init) => {
    if (!String(url).endsWith("/training/leaderboard")) return baseline!(url, init);
    const data = [{ rank: 7, userId: "user-7", name: "سالم علي الشريف", avatarColor: null, avatarInitials: null,
      points: 700, level: { level: 2, tier: "BRONZE", toNext: 300, pctIntoLevel: 40 } }];
    return Promise.resolve({ ok: true, status: 200, text: async () => JSON.stringify({ data }) } as Response);
  });
  try {
    const tree = await render(<QueryClientProvider client={client}><SafeAreaProvider><Achievements /></SafeAreaProvider></QueryClientProvider>);
    await fireEvent.press(tree.getByText("المتصدرون"));
    await waitFor(() => expect(tree.getByText("سالم علي الشريف")).toBeTruthy());
    expect(tree.getByLabelText("الترتيب 7")).toBeTruthy();
    expect(tree.queryByText("undefined undefined")).toBeNull();
    await tree.unmount();
  } finally {
    client.clear();
    if (baseline) request.mockImplementation(baseline);
  }
});
