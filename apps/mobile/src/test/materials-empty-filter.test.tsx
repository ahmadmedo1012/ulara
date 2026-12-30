/** A filter that matches nothing keeps the filter button, so it can be undone. */
import { fireEvent, render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { studentApi, type MaterialRow } from "@/api/student";
import MaterialsScreen from "../../app/student/materials";

const row = (id: string, type: MaterialRow["type"], courseName: string): MaterialRow =>
  ({ id, name: `ملف ${id}`, type, sizeBytes: 1, url: "/f", courseName });

afterEach(() => jest.restoreAllMocks());

it("keeps the filter button when nothing matches", async () => {
  jest.spyOn(studentApi, "materials").mockResolvedValue([row("a", "PDF", "الأول"), row("b", "VIDEO", "الثاني")]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><MaterialsScreen /></SafeAreaProvider></QueryClientProvider>,
  );
  try {
    await ui.findByText("ملف a");
    await fireEvent.press(ui.getByRole("button", { name: "تصفية" }));
    await fireEvent.press(await ui.findByText("الأول"));
    await fireEvent.press(ui.getAllByText("فيديو").at(-1)!);
    await fireEvent.press(ui.getByRole("button", { name: /تطبيق/ }));
    await ui.findByText("لا ملفّات تطابق التصفية");
    ui.getByRole("button", { name: "تصفية" });
  } finally {
    await ui.unmount();
    client.clear();
  }
});
