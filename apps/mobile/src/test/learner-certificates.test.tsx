/** A learner finds their certificate of attendance and anyone can check a code. */
import { act, fireEvent, render } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { router } from "expo-router";
import { certificatesApi } from "@/api/certificates";
import { ApiError } from "@/api/client";
import { trainingApi } from "@/api/training";
import Achievements from "../../app/achievements";
import Verify from "../../app/verify";
import Welcome from "../../app/auth";

jest.mock("@/hooks/useInstitutionScope", () => ({
  ...jest.requireActual("@/hooks/useInstitutionScope"),
  useInstitutionScope: () => null,
}));
afterEach(() => jest.restoreAllMocks());

async function mount(screen: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(<QueryClientProvider client={client}><SafeAreaProvider>{screen}</SafeAreaProvider></QueryClientProvider>);
  return { ui, close: async () => { await ui.unmount(); client.clear(); } };
}

const checked = {
  holderName: "آمنة", courseName: "السلامة", institutionName: "مركز", runStartsAt: null, runEndsAt: null,
  issuedAt: "2026-11-01T10:00:00.000Z", revokedAt: null, status: "VALID" as const,
  providerSuspended: true, licenceVerifiedAtIssue: false,
};

it("lists the learner's attendance certificate and opens its check", async () => {
  jest.spyOn(trainingApi, "badges").mockResolvedValue([]);
  jest.spyOn(trainingApi, "certificates").mockResolvedValue([]);
  jest.spyOn(certificatesApi, "mine").mockResolvedValue([
    { id: "r1", code: "ABCD2345EFGH6789", courseName: "السلامة", institutionName: "مركز", issuedAt: checked.issuedAt, revokedAt: null },
  ]);
  const push = jest.spyOn(router, "push").mockImplementation(() => {});
  const { ui, close } = await mount(<Achievements />);
  try {
    await fireEvent.press(ui.getByText("الشهادات"));
    await fireEvent.press(await ui.findByRole("button", { name: "التحقّق من شهادة السلامة" }));
    expect(push).toHaveBeenCalledWith({ pathname: "/verify", params: { code: "ABCD2345EFGH6789" } });
    expect(ui.queryByText("لم تحصل على شهادات بعد")).toBeNull();
  } finally {
    await close();
  }
});

it("checks a typed code and says what the certificate does not prove", async () => {
  const verify = jest.spyOn(certificatesApi, "verify").mockResolvedValue(checked);
  const { ui, close } = await mount(<Verify />);
  try {
    await fireEvent.changeText(ui.getByLabelText("رمز الشهادة"), "abcd-2345 efgh-6789");
    await fireEvent.press(ui.getByRole("button", { name: "تحقّق" }));
    expect(await ui.findByText("شهادة حضور سارية")).toBeTruthy();
    expect(verify).toHaveBeenCalledWith("ABCD2345EFGH6789");
    expect(ui.getByText(/الجهة المصدرة موقوفة حاليًا/)).toBeTruthy();
    expect(ui.getByText(/ولم تتحقّق ULARA من ترخيص الجهة/)).toBeTruthy();
  } finally {
    await close();
  }
});

it("tells an unknown code from a failed check", async () => {
  const verify = jest.spyOn(certificatesApi, "verify")
    .mockRejectedValueOnce(new ApiError("NOT_FOUND", "x", 404))
    .mockRejectedValue(new ApiError("HTTP_ERROR", "x", 500));
  const { ui, close } = await mount(<Verify />);
  try {
    await fireEvent.changeText(ui.getByLabelText("رمز الشهادة"), "AAAA");
    await fireEvent.press(ui.getByRole("button", { name: "تحقّق" }));
    expect(await ui.findByText(/لا توجد شهادة بهذا الرمز/)).toBeTruthy();
    await fireEvent.changeText(ui.getByLabelText("رمز الشهادة"), "BBBB");
    await fireEvent.press(ui.getByRole("button", { name: "تحقّق" }));
    expect(await ui.findByText("تعذّر التحقّق الآن.")).toBeTruthy();
    expect(verify).toHaveBeenCalledTimes(2);
  } finally {
    await close();
  }
});

it("never presents a saved answer as the check", async () => {
  const verify = jest.spyOn(certificatesApi, "verify").mockResolvedValue({ ...checked, status: "REVOKED" });
  // As the app holds it: fresh for 30s, and restored from disk for up to a day.
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000, gcTime: Infinity } } });
  client.setQueryData(["certificate", "ABCD2345EFGH6789"], checked);
  onlineManager.setOnline(false);
  const ui = await render(<QueryClientProvider client={client}><SafeAreaProvider><Verify /></SafeAreaProvider></QueryClientProvider>);
  try {
    await fireEvent.changeText(ui.getByLabelText("رمز الشهادة"), "ABCD2345EFGH6789");
    await fireEvent.press(ui.getByRole("button", { name: "تحقّق" }));
    expect(ui.queryByText("شهادة حضور سارية")).toBeNull();
    expect(ui.getByText("تعذّر التحقّق الآن.")).toBeTruthy();
    await act(async () => { onlineManager.setOnline(true); await client.resumePausedMutations(); });
    expect(await ui.findByText("شهادة حضور ملغاة")).toBeTruthy();
    expect(verify).toHaveBeenCalledTimes(1);
  } finally {
    onlineManager.setOnline(true);
    await ui.unmount();
    client.clear();
  }
});

it("a signed-out visitor can reach the check from the welcome screen", async () => {
  const push = jest.spyOn(router, "push").mockImplementation(() => {});
  const { ui, close } = await mount(<Welcome />);
  try {
    await fireEvent.press(ui.getByRole("link", { name: "التحقّق من شهادة" }));
    expect(push).toHaveBeenCalledWith("/verify");
  } finally {
    await close();
  }
});
