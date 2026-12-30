/** A provider can tell a recorded licence from one ULARA has checked. */
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { institutionalApi } from "@/api/institutional";
import { toast } from "@/components/ui/toast";
import { fullDate } from "@/lib/format";
import Licenses from "../../app/institution/licenses";

jest.mock("@/hooks/useInstitutionScope", () => ({
  ...jest.requireActual("@/hooks/useInstitutionScope"),
  useInstitutionScope: () => "i1",
}));
afterEach(() => {
  toast.hideAll();
  jest.restoreAllMocks();
});

const licence = (id: string, extra: object) =>
  ({ id, kind: "OPERATING_PERMIT", licenseNumber: id, status: "ACTIVE", expiresAt: null, authority: null, ...extra });

async function mount(kind: string, capabilities: string[] = []) {
  jest.spyOn(institutionalApi, "getMyPermissions").mockResolvedValue({ role: "ADMIN", capabilities, roleDefaults: [], membershipRole: null });
  jest.spyOn(institutionalApi, "listRegulatoryAuthorities").mockResolvedValue([{ id: "a1", code: "MOL", nameAr: "وزارة العمل" }]);
  jest.spyOn(institutionalApi, "getMyInstitutionProfile").mockResolvedValue({ institution: { kind: { code: kind } } } as never);
  jest.spyOn(institutionalApi, "listLicenses").mockResolvedValue({
    data: [
      licence("L-1", { verifiedAt: "2026-10-01T22:30:00.000Z" }),
      licence("L-2", { verifiedAt: null }),
      licence("L-3", { verifiedAt: null, status: "EXPIRED" }),
    ],
    meta: { page: 1, limit: 20, total: 3, totalPages: 1 },
  } as never);
  jest.spyOn(institutionalApi, "listInspections").mockResolvedValue({ data: [] } as never);
  jest.spyOn(institutionalApi, "listFindings").mockResolvedValue({ data: [] } as never);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><Licenses /></SafeAreaProvider></QueryClientProvider>,
  );
  return { ui, close: async () => { await ui.unmount(); client.clear(); } };
}

it("shows a provider which licence in force was checked and which was not", async () => {
  const { ui, close } = await mount("PRIVATE_TRAINING_PROVIDER");
  try {
    expect(await ui.findByText(`تحقّقت منه ULARA في ${fullDate("2026-10-02T12:00:00.000Z")}`)).toBeTruthy();
    expect(await ui.findAllByText("لم تتحقّق منه ULARA بعد")).toHaveLength(1);
  } finally {
    await close();
  }
});

it("does not flag a university's unchecked licence", async () => {
  const { ui, close } = await mount("PUBLIC_UNIVERSITY");
  try {
    expect(await ui.findByText(`تحقّقت منه ULARA في ${fullDate("2026-10-02T12:00:00.000Z")}`)).toBeTruthy();
    expect(ui.queryByText("لم تتحقّق منه ULARA بعد")).toBeNull();
  } finally {
    await close();
  }
});

it("offers no write without the accreditation capability", async () => {
  const { ui, close } = await mount("PRIVATE_TRAINING_PROVIDER");
  try {
    await ui.findByText(`تحقّقت منه ULARA في ${fullDate("2026-10-02T12:00:00.000Z")}`);
    expect(ui.queryByRole("button", { name: "ترخيص جديد" })).toBeNull();
    expect(ui.queryByRole("button", { name: "حالة الترخيص L-1" })).toBeNull();
  } finally {
    await close();
  }
});

it("records a licence with only what was filled in", async () => {
  const create = jest.spyOn(institutionalApi, "createLicense").mockResolvedValue({} as never);
  const { ui, close } = await mount("PRIVATE_TRAINING_PROVIDER", ["ACCREDITATION_MANAGE"]);
  try {
    await fireEvent.press(await ui.findByRole("button", { name: "ترخيص جديد" }));
    await fireEvent.press(ui.getByLabelText(/^النوع/));
    await fireEvent.press(await ui.findByLabelText("إذن مزاولة"));
    await fireEvent.press(ui.getByLabelText(/^الجهة المانحة/));
    await fireEvent.press(await ui.findByLabelText("وزارة العمل"));
    await fireEvent.changeText(ui.getByLabelText("رقم الترخيص/الإذن"), " 77 ");
    await fireEvent.changeText(ui.getByLabelText("تاريخ الانتهاء"), "2027-02-30");
    expect(ui.getByRole("button", { name: "تسجيل" })).toBeDisabled();
    await fireEvent.changeText(ui.getByLabelText("تاريخ الانتهاء"), "٢٠٢٧-٠٢-٠١");
    await fireEvent.press(ui.getByRole("button", { name: "تسجيل" }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0]![0]).toEqual({ kind: "OPERATING_PERMIT", authorityCode: "MOL", licenseNumber: "77", expiresAt: "2027-02-01" });
  } finally {
    await close();
  }
});

it("moves a licence only along the server's transitions", async () => {
  const move = jest.spyOn(institutionalApi, "updateLicenseStatus").mockResolvedValue({} as never);
  const { ui, close } = await mount("PRIVATE_TRAINING_PROVIDER", ["ACCREDITATION_MANAGE"]);
  try {
    await fireEvent.press(await ui.findByRole("button", { name: "حالة الترخيص L-1" }));
    expect(ui.queryByRole("button", { name: "تغيير إلى: ساري" })).toBeNull();
    await fireEvent.press(ui.getByRole("button", { name: "تغيير إلى: موقوف" }));
    await waitFor(() => expect(move).toHaveBeenCalledWith("L-1", "SUSPENDED"));
  } finally {
    await close();
  }
});

it("revokes or expires a licence only after a second tap", async () => {
  const move = jest.spyOn(institutionalApi, "updateLicenseStatus").mockResolvedValue({} as never);
  const { ui, close } = await mount("PRIVATE_TRAINING_PROVIDER", ["ACCREDITATION_MANAGE"]);
  try {
    await fireEvent.press(await ui.findByRole("button", { name: "حالة الترخيص L-1" }));
    for (const final of ["ملغى", "منتهي"]) {
      await fireEvent.press(ui.getByRole("button", { name: `تغيير إلى: ${final}` }));
      expect(move).not.toHaveBeenCalled();
      await fireEvent.press(ui.getByRole("button", { name: "تراجع" }));
    }
    await fireEvent.press(ui.getByRole("button", { name: "تغيير إلى: ملغى" }));
    await fireEvent.press(ui.getByRole("button", { name: "تأكيد: ملغى" }));
    await waitFor(() => expect(move).toHaveBeenCalledWith("L-1", "REVOKED"));
  } finally {
    await close();
  }
});
