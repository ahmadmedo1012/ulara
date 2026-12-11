import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render } from "@testing-library/react-native";
import { router } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import CollegeDetail from "../../app/colleges/[id]";
import { ApiError } from "@/api/client";
import { collegesApi } from "@/api/catalog";
import { MOCK_ROUTER_PARAMS } from "./setup";

jest.mock("@/api/catalog", () => ({ collegesApi: { detail: jest.fn() } }));
const detail = jest.mocked(collegesApi.detail);
const valid = { id: "college-1", name: "كلّيّة الاختبار", stats: { studentCount: 0 } };
let tree: Awaited<ReturnType<typeof render>> | undefined;
let client: QueryClient;

beforeEach(() => {
  detail.mockReset();
  jest.mocked(router.replace).mockClear();
  MOCK_ROUTER_PARAMS.id = valid.id;
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
});
afterEach(async () => {
  try { await tree?.unmount(); } finally { tree = undefined; client.clear(); delete MOCK_ROUTER_PARAMS.id; }
});

async function mount() {
  tree = await render(<QueryClientProvider client={client}><SafeAreaProvider><CollegeDetail /></SafeAreaProvider></QueryClientProvider>);
  return tree;
}

it.each([undefined, ["one", "two"]])("does not fetch an invalid or ambiguous link (%p)", async (id) => {
  MOCK_ROUTER_PARAMS.id = id;
  const view = await mount();
  expect(view.getByText("رابط الكلّيّة غير مكتمل")).toBeTruthy();
  expect(detail).not.toHaveBeenCalled();
  await fireEvent.press(view.getByRole("button", { name: "عرض دليل الكلّيّات" }));
  expect(router.replace).toHaveBeenCalledWith("/colleges");
});

it("shows a real 404 as unavailable with a directory action, not a retry", async () => {
  detail.mockRejectedValue(new ApiError("NOT_FOUND", "Unavailable", 404));
  const view = await mount();
  expect(await view.findByText("الكلّيّة غير متاحة")).toBeTruthy();
  expect(view.queryByRole("button", { name: "إعادة المحاولة" })).toBeNull();
  expect(view.getByRole("button", { name: "عرض دليل الكلّيّات" })).toBeTruthy();
});

it.each([null, { ...valid }, { ...valid, departments: [null] }, { ...valid, departments: [], city: { unexpected: true } }])("treats malformed successful data (%p) as a load failure, then retries to real rows", async (bad) => {
  detail.mockResolvedValueOnce(bad as unknown as Awaited<ReturnType<typeof detail>>)
    .mockResolvedValue({ ...valid, departments: [{ id: "dept-1", name: "الحوسبة" }] });
  const view = await mount();
  expect(await view.findByText("تعذّر تحميل بيانات الكلّيّة.")).toBeTruthy();
  expect(view.queryByText("الكلّيّة غير متاحة")).toBeNull();
  await fireEvent.press(view.getByRole("button", { name: "إعادة المحاولة" }));
  expect(await view.findByText("الحوسبة")).toBeTruthy();
  expect(detail).toHaveBeenCalledTimes(2);
});

it("distinguishes valid empty departments from unavailable and respects guest-zero policy", async () => {
  detail.mockResolvedValue({ ...valid, city: null, departments: [] });
  const view = await mount();
  expect(await view.findByText("لا توجد أقسام مدرجة لهذه الكلّيّة.")).toBeTruthy();
  expect(view.queryByText("إجمالي الطلاب")).toBeNull();
  expect(view.queryByRole("button", { name: "إعادة المحاولة" })).toBeNull();
});
