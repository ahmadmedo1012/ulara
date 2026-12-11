import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ownerApi } from "@/api/owner";
import { toast } from "@/components/ui/toast";
import OwnerInstitutionDetail from "../../../app/owner/institutions/[slug]";
import { MOCK_ROUTER_PARAMS } from "../../test/setup";

jest.mock("@/api/owner", () => ({
  ownerApi: { institutions: jest.fn(), provisionAdmin: jest.fn() },
}));

const scope = "حفظ العضوية لا يغيّر دور الحساب على المنصّة ولا يضمن الوصول إلى أدوات المسجل.";

test("existing account flow describes and saves the membership without promising registrar access", async () => {
  MOCK_ROUTER_PARAMS.slug = "sample-college";
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  jest.mocked(ownerApi.institutions).mockResolvedValue([
    { id: "inst-1", slug: "sample-college", name: "كلية الاختبار", status: "ACTIVE" },
  ]);
  jest.mocked(ownerApi.provisionAdmin).mockResolvedValue({ membership: { role: "ADMIN", isActive: true } });
  const success = jest.spyOn(toast, "success").mockImplementation(() => undefined);
  try {
    const ui = await render(
      <QueryClientProvider client={client}>
        <SafeAreaProvider><OwnerInstitutionDetail /></SafeAreaProvider>
      </QueryClientProvider>,
    );
    expect(await ui.findByText("عضوية المسجل العام")).toBeTruthy();
    await fireEvent.press(ui.getByRole("button", { name: "فتح النموذج" }));
    expect(await ui.findByText(scope)).toBeTruthy();
    await fireEvent.changeText(ui.getByLabelText("البريد الإلكتروني"), "  EXISTING@example.test  ");
    await fireEvent.changeText(ui.getByLabelText("الاسم الأول"), "  اسم  ");
    const save = ui.getByRole("button", { name: "حفظ العضوية" });
    await fireEvent.press(save);
    await waitFor(() => {
      expect(ownerApi.provisionAdmin).toHaveBeenCalledTimes(1);
      expect(ownerApi.provisionAdmin).toHaveBeenCalledWith("inst-1", {
        mode: "existing", email: "existing@example.test", firstName: "اسم",
      });
      expect(success).toHaveBeenCalledWith(
        `الحساب: existing@example.test، المؤسسة: «كلية الاختبار». ${scope}`,
        "تم حفظ عضوية المسجل العام",
      );
      expect(ui.queryByText(scope)).toBeNull();
    });
  } finally {
    delete MOCK_ROUTER_PARAMS.slug;
    success.mockRestore();
    client.clear();
  }
});
