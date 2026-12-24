import { act, fireEvent, render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { catalogApi } from "@/api/catalog";
import { studentApi } from "@/api/student";
import type { Book, Loan } from "@/api/types";
import LibraryScreen from "../../app/student/library";

const available: Book = { id: "book-1", title: "كتاب متاح تجريبي", author: "مؤلف تجريبي", totalCopies: 2, availableCopies: 2 };
const loan: Loan = { id: "loan-1", book: { ...available, id: "book-2", title: "الكتاب المستعار سابقاً" }, status: "ACTIVE", dueAt: "2026-12-30T12:00:00Z" };
const searchHint = "ابحث عن كتاب أو مؤلف…";
const unmatched = "لا يوجد هذا العنوان";
const page = (data: Book[]) => ({ data, meta: { page: 1, limit: 20, total: data.length, totalPages: 1 } });

async function mount() {
  jest.spyOn(studentApi, "loans").mockResolvedValue([loan]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const view = await render(<QueryClientProvider client={client}><SafeAreaProvider><LibraryScreen /></SafeAreaProvider></QueryClientProvider>);
  const close = async () => { await view.unmount(); client.clear(); };
  const header = async () => {
    expect(await view.findByPlaceholderText(searchHint)).toBeTruthy();
    expect(view.getByRole("button", { name: "تصفية" })).toBeTruthy();
    expect(await view.findByText(loan.book!.title)).toBeTruthy();
    expect(view.getByText(/^موعد الإرجاع:/)).toBeTruthy();
    expect(view.getByRole("button", { name: `إرجاع ${loan.book!.title}` })).toBeEnabled();
  };
  return { view, header, close };
}

afterEach(() => jest.restoreAllMocks());

it("keeps the search and active loan on a no-match page and recovers through the normal clear control", async () => {
  jest.spyOn(catalogApi, "libraryBooks").mockImplementation(async (q) => page(q?.q ? [] : [available]));
  const { view, header, close } = await mount();
  try {
    await view.findByText(available.title);
    await header();
    await fireEvent.changeText(view.getByPlaceholderText(searchHint), unmatched);
    await view.findByText("لا توجد كتب مطابقة");
    await header();
    expect(view.getByDisplayValue(unmatched)).toBeTruthy();
    await fireEvent.press(view.getByRole("button", { name: "مسح البحث" }));
    expect(await view.findByText(available.title)).toBeTruthy();
    expect(view.queryByText("لا توجد كتب مطابقة")).toBeNull();
  } finally { await close(); }
});

it("shows the independently loaded loan when the first catalog page is confirmed empty", async () => {
  jest.spyOn(catalogApi, "libraryBooks").mockResolvedValue(page([]));
  const { view, header, close } = await mount();
  try {
    expect(await view.findByText("لا توجد ملفات")).toBeTruthy();
    await header();
  } finally { await close(); }
});

it("keeps controls and loans during initial loading and failure, then retries the catalog", async () => {
  let fail: (error: Error) => void = () => { throw new Error("Missing catalog rejecter"); };
  const loading = new Promise<ReturnType<typeof page>>((_, reject) => { fail = reject; });
  const request = jest.spyOn(catalogApi, "libraryBooks").mockReturnValueOnce(loading).mockResolvedValue(page([available]));
  const { view, header, close } = await mount();
  try {
    expect(request).toHaveBeenCalledTimes(1);
    expect(view.queryByText(available.title)).toBeNull();
    expect(view.queryByText("لا توجد ملفات")).toBeNull();
    await header();
    await act(() => fail(new Error("تعذّر تحميل قائمة الكتب في الاختبار")));
    expect(await view.findByText("تعذّر تحميل قائمة الكتب في الاختبار")).toBeTruthy();
    await header();
    await fireEvent.press(view.getByRole("button", { name: "إعادة المحاولة" }));
    expect(await view.findByText(available.title)).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(2);
  } finally { await close(); }
});
