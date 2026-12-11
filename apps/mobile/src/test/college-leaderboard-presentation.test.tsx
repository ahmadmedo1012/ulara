import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render } from "@testing-library/react-native";
import { router } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import CollegesLeaderboard from "../../app/colleges/leaderboard";
import { ApiError } from "@/api/client";
import { collegesApi } from "@/api/catalog";

jest.mock("@/api/catalog", () => ({ collegesApi: { leaderboard: jest.fn() } }));
const leaderboard = jest.mocked(collegesApi.leaderboard);
const rows = [
  { id: "three", name: "الكلّيّة الثالثة", city: "طرابلس", totalXp: 0, ranks: { totalXp: 3 } },
  { id: "first-a", name: "الكلّيّة ألف", city: "طرابلس", totalXp: 6, ranks: { totalXp: 1 } },
  { id: "first-b", name: "الكلّيّة باء", city: "طرابلس", totalXp: 6, ranks: { totalXp: 1 } },
];
let tree: Awaited<ReturnType<typeof render>> | undefined;
let client: QueryClient;
beforeEach(() => {
  leaderboard.mockReset();
  jest.mocked(router.push).mockClear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
});
afterEach(async () => {
  try { await tree?.unmount(); } finally { tree = undefined; client.clear(); }
});
async function mount() {
  tree = await render(<QueryClientProvider client={client}><SafeAreaProvider><CollegesLeaderboard /></SafeAreaProvider></QueryClientProvider>);
  return tree;
}

it("shows tied server ranks and real zero points without positional guesses", async () => {
  leaderboard.mockResolvedValue(rows);
  const view = await mount();
  await view.findByRole("button", { name: "الترتيب 3: الكلّيّة الثالثة، 0 نقطة" });
  expect(view.getAllByRole("button", { name: /^الترتيب/ }).map(row => row.props.accessibilityLabel)).toEqual([
    "الترتيب 1: الكلّيّة ألف، 6 نقطة", "الترتيب 1: الكلّيّة باء، 6 نقطة", "الترتيب 3: الكلّيّة الثالثة، 0 نقطة",
  ]);
  expect(view.getAllByText("1")).toHaveLength(2);
  expect(view.getByText("0")).toBeTruthy();
  expect(view.getByText("يعرض الجدول مجموع نقاط طلاب كل كلّيّة.")).toBeTruthy();
  expect(view.queryByText(/بيانات تجريبية/)).toBeNull();
  await fireEvent.press(view.getByRole("button", { name: /الكلّيّة باء/ }));
  expect(router.push).toHaveBeenCalledWith("/colleges/first-b");
});

it("shows a true empty when the normalized array is empty", async () => {
  leaderboard.mockResolvedValue([]);
  const view = await mount();
  expect(await view.findByText("لوحة منافسة الكلّيّات فارغة")).toBeTruthy();
  expect(view.queryByRole("button", { name: "إعادة المحاولة" })).toBeNull();
});

it("shows a retryable failure when the API rejects a malformed payload", async () => {
  leaderboard.mockRejectedValueOnce(new ApiError("BAD_JSON", "Invalid response", 200)).mockResolvedValue(rows);
  const view = await mount();
  await fireEvent.press(await view.findByRole("button", { name: "إعادة المحاولة" }));
  expect(await view.findByRole("button", { name: /الكلّيّة ألف/ })).toBeTruthy();
  expect(view.queryByText("لوحة منافسة الكلّيّات فارغة")).toBeNull();
});
