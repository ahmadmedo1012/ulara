import { act, render } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { studentApi, type MaterialRow } from "@/api/student";
import MaterialsScreen from "../../app/student/materials";

const offline = "أنت غير متصل بالإنترنت";
const empty = "لا توجد ملفات";
const key = ["me", "materials", null] as const;
const file: MaterialRow = { id: "fixture", name: "ملف محلي للتجربة", type: "PDF", sizeBytes: 150, url: "/fixture.pdf", courseName: "مقرر تجريبي" };

async function mount(cached?: MaterialRow[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  if (cached) client.setQueryData(key, cached);
  const view = await render(<QueryClientProvider client={client}><SafeAreaProvider><MaterialsScreen /></SafeAreaProvider></QueryClientProvider>);
  const close = async () => { await view.unmount(); client.clear(); };
  return { view, close };
}

afterEach(() => { jest.restoreAllMocks(); onlineManager.setOnline(true); });

it.each([
  { label: "confirmed empty", data: [], expected: empty },
  { label: "real rows", data: [file], expected: file.name },
])("shows pending offline with no GET, then renders $label after a single reconnect GET", async ({ data, expected }) => {
  const get = jest.spyOn(studentApi, "materials").mockResolvedValue(data);
  onlineManager.setOnline(false);
  const { view, close } = await mount();
  try {
    expect(view.getByText(offline)).toBeTruthy();
    expect(view.queryByText(empty)).toBeNull();
    expect(get).not.toHaveBeenCalled();
    await act(async () => onlineManager.setOnline(true));
    expect(await view.findByText(expected)).toBeTruthy();
    expect(view.queryByText(offline)).toBeNull();
    expect(get).toHaveBeenCalledTimes(1);
  } finally { await close(); }
});

it.each([
  { label: "confirmed empty", data: [], expected: empty },
  { label: "real rows", data: [file], expected: file.name },
])("keeps cached $label visible offline with no GET", async ({ data, expected }) => {
  const get = jest.spyOn(studentApi, "materials").mockResolvedValue([]);
  onlineManager.setOnline(false);
  const { view, close } = await mount(data);
  try {
    expect(view.getByText(expected)).toBeTruthy();
    expect(view.queryByText(offline)).toBeNull();
    expect(get).not.toHaveBeenCalled();
  } finally { await close(); }
});
