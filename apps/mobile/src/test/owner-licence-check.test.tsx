/** The owner checks a recorded licence, against the record they saw. */
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ownerApi } from "@/api/owner";
import { toast } from "@/components/ui/toast";
import { LicenceCheck } from "@/features/governance/licence-check";

afterEach(() => {
  toast.hideAll();
  jest.restoreAllMocks();
});

const licence = (id: string, extra: object = {}) => ({
  id, kind: "OPERATING_PERMIT", licenseNumber: id, status: "ACTIVE", expiresAt: null, documentRef: null,
  verifiedAt: null, updatedAt: "2026-12-01T10:00:00.000Z", authority: { nameAr: "وزارة العمل" }, ...extra,
});

async function mount(rows: object[]) {
  jest.spyOn(ownerApi, "institutionLicences").mockResolvedValue(rows as never);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><LicenceCheck institutionId="i1" institutionName="مركز" /></SafeAreaProvider></QueryClientProvider>,
  );
  return { ui, close: async () => { await ui.unmount(); client.clear(); } };
}

it("writes only after confirmation, carrying the record's version", async () => {
  const verify = jest.spyOn(ownerApi, "verifyLicence").mockResolvedValue(undefined);
  const { ui, close } = await mount([licence("L-1")]);
  try {
    await fireEvent.press(await ui.findByText("تأكيد التحقّق"));
    expect(verify).not.toHaveBeenCalled();
    await fireEvent.press(await ui.findByText("تأكيد"));
    await waitFor(() => expect(verify).toHaveBeenCalledWith("L-1", true, "2026-12-01T10:00:00.000Z"));
    await waitFor(() => expect(ownerApi.institutionLicences).toHaveBeenCalledTimes(2));
  } finally {
    await close();
  }
});

it("offers a check only for a licence in force, and withdrawal for any checked one", async () => {
  const verify = jest.spyOn(ownerApi, "verifyLicence").mockResolvedValue(undefined);
  const { ui, close } = await mount([
    licence("L-2", { status: "EXPIRED" }),
    licence("L-3", { expiresAt: "2020-01-01T00:00:00.000Z" }),
    licence("L-4", { status: "SUSPENDED", verifiedAt: "2026-10-01T12:00:00.000Z" }),
  ]);
  try {
    await fireEvent.press(await ui.findByText("سحب التحقّق"));
    expect(ui.queryByText("تأكيد التحقّق")).toBeNull();
    await fireEvent.press(await ui.findByText("سحب"));
    await waitFor(() => expect(verify).toHaveBeenCalledWith("L-4", false, "2026-12-01T10:00:00.000Z"));
  } finally {
    await close();
  }
});
